import React, { useState, useEffect } from 'react';
import {
  FileText,
  Share2,
  CheckCircle2,
  Banknote,
  DollarSign,
  AlertCircle,
  Clock,
  Sparkles,
  Phone,
  Save,
  Calendar,
  History
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import {
  formatWhatsAppDailyClosing,
  openWhatsApp
} from '../utils/whatsappHelper';
import {
  SaleDao,
  FiadoDao,
  CashClosingDao,
  CashClosingEntity,
  AppSettings
} from '../db/roomDatabase';

interface DailyCashClosingScreenProps {
  settings: AppSettings;
  cashierRole: 'ADMIN' | 'VENDEDOR';
  cashierName: string;
  onRefreshData: () => void;
}

export const DailyCashClosingScreen: React.FC<DailyCashClosingScreenProps> = ({
  settings,
  cashierRole,
  cashierName,
  onRefreshData
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [initialFund, setInitialFund] = useState<number>(20000); // ₡20,000 initial cash fund
  const [actualCashInDrawer, setActualCashInDrawer] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [savedClosing, setSavedClosing] = useState<CashClosingEntity | null>(null);
  const [pastClosings, setPastClosings] = useState<CashClosingEntity[]>([]);

  // Computed metrics for selected date
  const [totalCashSales, setTotalCashSales] = useState<number>(0);
  const [totalSinpeSales, setTotalSinpeSales] = useState<number>(0);
  const [totalCardSales, setTotalCardSales] = useState<number>(0);
  const [totalFiadoSales, setTotalFiadoSales] = useState<number>(0);
  const [totalFiadoCollectedCash, setTotalFiadoCollectedCash] = useState<number>(0);
  const [salesCount, setSalesCount] = useState<number>(0);

  useEffect(() => {
    calculateClosingMetrics();
    loadPastClosings();
  }, [selectedDate]);

  const loadPastClosings = async () => {
    const list = await CashClosingDao.getAll();
    setPastClosings(list);
    const existingToday = list.find((c) => c.dateStr === selectedDate);
    if (existingToday) {
      setSavedClosing(existingToday);
      setInitialFund(existingToday.initialCashFund);
      setActualCashInDrawer(existingToday.actualCashInDrawer.toString());
      setNotes(existingToday.notes || '');
      setIsSaved(true);
    } else {
      setSavedClosing(null);
      setIsSaved(false);
    }
  };

  const calculateClosingMetrics = async () => {
    // 1. Get sales for date
    const daySales = await SaleDao.getByDate(selectedDate);
    let cash = 0;
    let sinpe = 0;
    let card = 0;
    let fiado = 0;

    daySales.forEach((s) => {
      if (s.paymentMethod === 'EFECTIVO') cash += s.total;
      else if (s.paymentMethod === 'SINPE') sinpe += s.total;
      else if (s.paymentMethod === 'TARJETA') card += s.total;
      else if (s.paymentMethod === 'FIADO') fiado += s.total;
    });

    setTotalCashSales(cash);
    setTotalSinpeSales(sinpe);
    setTotalCardSales(card);
    setTotalFiadoSales(fiado);
    setSalesCount(daySales.length);

    // 2. Get Fiado cash collections for this date
    const allFiados = await FiadoDao.getAll();
    let fiadoCashCollected = 0;
    allFiados.forEach((f) => {
      f.payments.forEach((p) => {
        if (p.date.startsWith(selectedDate) && p.paymentMethod === 'EFECTIVO') {
          fiadoCashCollected += p.amount;
        }
      });
    });
    setTotalFiadoCollectedCash(fiadoCashCollected);

    // Default physical cash to expected cash initially
    const expected = initialFund + cash + fiadoCashCollected;
    if (!actualCashInDrawer) {
      setActualCashInDrawer(expected.toString());
    }
  };

  const expectedCash = initialFund + totalCashSales + totalFiadoCollectedCash;
  const actualCashNum = parseFloat(actualCashInDrawer) || 0;
  const difference = actualCashNum - expectedCash;
  const totalSalesAllMethods = totalCashSales + totalSinpeSales + totalCardSales + totalFiadoSales;

  const currentClosingObject: CashClosingEntity = {
    id: `closing-${selectedDate}`,
    dateStr: selectedDate,
    closedAt: new Date().toISOString(),
    closedBy: cashierName,
    initialCashFund: initialFund,
    totalCashSales: totalCashSales,
    totalSinpeSales: totalSinpeSales,
    totalCardSales: totalCardSales,
    totalFiadoSales: totalFiadoSales,
    totalFiadoCollectedCash: totalFiadoCollectedCash,
    totalExpectedCash: expectedCash,
    actualCashInDrawer: actualCashNum,
    difference: difference,
    salesCount: salesCount,
    notes: notes
  };

  const handleSaveClosing = async () => {
    sounds.playCashRegister();
    await CashClosingDao.insert(currentClosingObject);
    setIsSaved(true);
    setSavedClosing(currentClosingObject);
    await loadPastClosings();
    onRefreshData();
  };

  const handleShareToWhatsApp = () => {
    sounds.playTap();
    const message = formatWhatsAppDailyClosing(savedClosing || currentClosingObject, settings);
    openWhatsApp(settings.ownerWhatsApp, message);
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Date Header Selector */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Cierre Diario de Caja
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mt-0.5">
            <Calendar className="w-4 h-4 text-emerald-600" />
            Fecha: {selectedDate}
          </h2>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Seleccionar fecha de cierre"
          className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Sales Summary Breakdown Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Ventas Registradas del Día
          </span>
          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono-numbers">
            {settings.currencySymbol}{totalSalesAllMethods.toLocaleString()} ({salesCount} ventas)
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-600" /> Efectivo en mostrador
            </span>
            <span className="font-bold font-mono-numbers">
              {settings.currencySymbol}{totalCashSales.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-blue-600" /> Sinpe Móvil / Transferencias
            </span>
            <span className="font-bold font-mono-numbers">
              {settings.currencySymbol}{totalSinpeSales.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-indigo-600" /> Tarjetas (Datáfono)
            </span>
            <span className="font-bold font-mono-numbers">
              {settings.currencySymbol}{totalCardSales.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-600" /> Fiados dados hoy
            </span>
            <span className="font-bold font-mono-numbers text-amber-600">
              {settings.currencySymbol}{totalFiadoSales.toLocaleString()}
            </span>
          </div>

          {totalFiadoCollectedCash > 0 && (
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 pt-1 border-t border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2 font-medium">
                📥 Abonos de fiados recibidos en efectivo
              </span>
              <span className="font-bold font-mono-numbers">
                +{settings.currencySymbol}{totalFiadoCollectedCash.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Cash Drawer Arqueo Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
          Arqueo de Gaveta (Control de Efectivo Físico)
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
              Fondo inicial de caja (para dar vuelto)
            </label>
            <input
              type="number"
              value={initialFund}
              onChange={(e) => setInitialFund(parseFloat(e.target.value) || 0)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold font-mono-numbers focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
              Efectivo total esperado en gaveta
            </label>
            <div className="w-full bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-black text-slate-900 dark:text-slate-100 font-mono-numbers">
              {settings.currencySymbol}{expectedCash.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Physical Cash Recount Input */}
        <div>
          <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1">
            Recuento Físico: ¿Cuánto dinero hay en la gaveta? ({settings.currencySymbol}) *
          </label>
          <input
            type="number"
            value={actualCashInDrawer}
            onChange={(e) => setActualCashInDrawer(e.target.value)}
            placeholder="0"
            className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-emerald-500/50 rounded-2xl px-4 py-2.5 text-lg font-black text-slate-900 dark:text-slate-100 font-mono-numbers focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Real-time Difference Badge */}
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between ${
            difference === 0
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : difference > 0
              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {difference === 0 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold">
                {difference === 0
                  ? 'Cuadre Exacto de Caja'
                  : difference > 0
                  ? 'Sobrante en Gaveta'
                  : 'Faltante en Gaveta'}
              </div>
              <div className="text-[11px] opacity-80">
                {difference === 0
                  ? 'El dinero en físico coincide exactamente con lo registrado'
                  : difference > 0
                  ? 'Hay más dinero físico en gaveta que el registrado'
                  : 'Falta dinero físico con respecto a las ventas registradas'}
              </div>
            </div>
          </div>

          <div className="text-base font-black font-mono-numbers">
            {difference > 0 ? `+${settings.currencySymbol}${difference.toLocaleString()}` : difference === 0 ? `${settings.currencySymbol}0` : `-${settings.currencySymbol}${Math.abs(difference).toLocaleString()}`}
          </div>
        </div>

        {/* Observations input */}
        <div>
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
            Observaciones o notas del cajero
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej: Se compraron bolsas plásticas por ₡2,000 / Turno de la tarde..."
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Save and Share Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <button
          onClick={handleSaveClosing}
          className="h-14 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
        >
          <Save className="w-4 h-4 text-emerald-400" />
          <span>{isSaved ? 'Cierre Guardado ✓' : 'Guardar en Room'}</span>
        </button>

        <button
          onClick={handleShareToWhatsApp}
          className="h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-700/20 active:scale-95 transition-all"
        >
          <Share2 className="w-4 h-4" />
          <span>Compartir por WhatsApp</span>
        </button>
      </div>

      {/* Past Closings History */}
      {pastClosings.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            <History className="w-4 h-4 text-slate-400" />
            Historial de Cierres Anteriores ({pastClosings.length})
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
            {pastClosings.map((c) => (
              <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">{c.dateStr}</div>
                  <div className="text-[10px] text-slate-400">
                    Por {c.closedBy} · {c.salesCount} ventas
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-bold text-emerald-600 font-mono-numbers">
                    {settings.currencySymbol}{(c.totalCashSales + c.totalSinpeSales + c.totalCardSales + c.totalFiadoSales).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-numbers">
                    Dif: {c.difference >= 0 ? `+${c.difference}` : c.difference}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
