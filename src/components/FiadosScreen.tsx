import React, { useState, useEffect } from 'react';
import {
  Layers,
  Phone,
  Calendar,
  DollarSign,
  Share2,
  CheckCircle2,
  Plus,
  Trash2,
  Clock,
  Sparkles,
  ArrowRight,
  CreditCard,
  Banknote,
  Search
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import { formatWhatsAppFiadoReminder, openWhatsApp } from '../utils/whatsappHelper';
import {
  FiadoDao,
  FiadoEntity,
  FiadoPaymentRecord,
  AppSettings
} from '../db/roomDatabase';

interface FiadosScreenProps {
  settings: AppSettings;
  cashierRole: 'ADMIN' | 'VENDEDOR';
  cashierName: string;
  onRefreshData: () => void;
}

export const FiadosScreen: React.FC<FiadosScreenProps> = ({
  settings,
  cashierRole,
  cashierName,
  onRefreshData
}) => {
  const [fiados, setFiados] = useState<FiadoEntity[]>([]);
  const [selectedFiado, setSelectedFiado] = useState<FiadoEntity | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'EFECTIVO' | 'SINPE' | 'TARJETA'>('EFECTIVO');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<'PENDIENTES' | 'TODOS'>('PENDIENTES');

  useEffect(() => {
    loadFiados();
  }, []);

  const loadFiados = async () => {
    const list = await FiadoDao.getAll();
    setFiados(list);
  };

  const handleOpenPayment = (fiado: FiadoEntity) => {
    sounds.playTap();
    setSelectedFiado(fiado);
    setPaymentAmount(fiado.remainingAmount.toString());
    setShowPaymentModal(true);
  };

  const handleRecordPayment = async () => {
    if (!selectedFiado) return;
    const amountNum = parseFloat(paymentAmount);
    if (isNaN(amountNum) || amountNum <= 0) return;

    sounds.playCashRegister();

    const payment: FiadoPaymentRecord = {
      id: `pay-${Date.now()}`,
      date: new Date().toISOString(),
      amount: amountNum,
      receivedBy: cashierName,
      paymentMethod: paymentMethod
    };

    await FiadoDao.addPayment(selectedFiado.id, payment);
    setShowPaymentModal(false);
    setSelectedFiado(null);
    setPaymentAmount('');
    await loadFiados();
    onRefreshData();
  };

  const handleSendReminderWhatsApp = (fiado: FiadoEntity) => {
    sounds.playTap();
    const msg = formatWhatsAppFiadoReminder(fiado, settings);
    openWhatsApp(fiado.customerPhone, msg);
  };

  const handleDeleteFiado = async (id: string) => {
    sounds.playTap();
    await FiadoDao.delete(id);
    await loadFiados();
    onRefreshData();
  };

  // Filtered list
  const pendingFiados = fiados.filter((f) => f.status !== 'PAGADO');
  const baseList = filterTab === 'PENDIENTES' ? pendingFiados : fiados;
  const filteredFiados = baseList.filter((f) =>
    f.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.notes?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPendingAmount = pendingFiados.reduce((sum, f) => sum + f.remainingAmount, 0);

  return (
    <div className="space-y-4 pb-4">
      {/* Metric Card: Total Pending Debts */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
              Total Fiados Pendientes (Fin de semana)
            </span>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono-numbers mt-0.5">
              {settings.currencySymbol}{totalPendingAmount.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {pendingFiados.length} clientes con cuentas pendientes de cobro
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl shrink-0">
          <button
            onClick={() => setFilterTab('PENDIENTES')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              filterTab === 'PENDIENTES'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Pendientes ({pendingFiados.length})
          </button>
          <button
            onClick={() => setFilterTab('TODOS')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              filterTab === 'TODOS'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Todos ({fiados.length})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cliente fiado..."
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Fiados List */}
      {filteredFiados.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400 shadow-sm">
          <Layers className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-700" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No hay fiados {filterTab === 'PENDIENTES' ? 'pendientes' : 'registrados'}
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Cuando realice una venta o aliste un pedido marcado como "Fiado a fin de semana", aparecerá automáticamente en esta lista.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFiados.map((fiado) => {
            const isPaid = fiado.status === 'PAGADO';
            const isPartial = fiado.status === 'PARCIAL';

            return (
              <div
                key={fiado.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {fiado.customerName}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : isPartial
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {isPaid ? 'Cancelado' : isPartial ? 'Abono Parcial' : 'Pendiente'}
                      </span>
                    </div>

                    {fiado.customerPhone && (
                      <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{fiado.customerPhone}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 mt-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pago comprometido: <b>{fiado.dueDate}</b></span>
                    </div>

                    {fiado.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl">
                        {fiado.notes}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">Saldo Pendiente</span>
                    <div className="text-lg font-black text-amber-600 dark:text-amber-400 font-mono-numbers">
                      {settings.currencySymbol}{fiado.remainingAmount.toLocaleString()}
                    </div>
                    {fiado.originalAmount !== fiado.remainingAmount && (
                      <div className="text-[11px] text-slate-400 line-through font-mono-numbers">
                        Original: {settings.currencySymbol}{fiado.originalAmount.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {/* Payments logged history */}
                {fiado.payments.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                      Abonos recibidos:
                    </span>
                    <div className="space-y-1">
                      {fiado.payments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-slate-600 dark:text-slate-300 text-[11px]">
                          <span>
                            {new Date(p.date).toLocaleDateString([], { day: '2-digit', month: 'short' })} · {p.receivedBy} ({p.paymentMethod})
                          </span>
                          <span className="font-bold text-emerald-600 font-mono-numbers">
                            +{settings.currencySymbol}{p.amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions Strip */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSendReminderWhatsApp(fiado)}
                      className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      title="Enviar recordatorio amistoso a WhatsApp"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Cobrar por WhatsApp
                    </button>

                    {cashierRole === 'ADMIN' && (
                      <button
                        onClick={() => handleDeleteFiado(fiado.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                        title="Eliminar fiado"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!isPaid && (
                    <button
                      onClick={() => handleOpenPayment(fiado)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Abonar / Cancelar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedFiado && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Registrar Cobro de Fiado
                </h3>
                <p className="text-xs text-slate-500">
                  Cliente: <b>{selectedFiado.customerName}</b>
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400">Saldo actual</span>
                <div className="text-lg font-black text-amber-600 dark:text-amber-400 font-mono-numbers">
                  {settings.currencySymbol}{selectedFiado.remainingAmount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Input amount */}
            <div className="mb-4">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Monto que entrega el cliente ({settings.currencySymbol})
              </label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-base font-bold text-slate-900 dark:text-slate-100 font-mono-numbers focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setPaymentAmount(selectedFiado.remainingAmount.toString())}
                  className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold border border-emerald-200 dark:border-emerald-800"
                >
                  Pagar total ({settings.currencySymbol}{selectedFiado.remainingAmount.toLocaleString()})
                </button>
              </div>
            </div>

            {/* Payment method selector */}
            <div className="mb-4">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Método de pago recibido
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'EFECTIVO', label: 'Efectivo', icon: Banknote },
                  { id: 'SINPE', label: 'Sinpe', icon: Phone },
                  { id: 'TARJETA', label: 'Tarjeta', icon: CreditCard }
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as any)}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                      paymentMethod === m.id
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-400/30'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <m.icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRecordPayment}
                className="flex-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-2 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                Registrar Cobro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
