import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Search,
  Trash2,
  Receipt,
  Mic,
  MessageSquare,
  Sparkles,
  Banknote,
  Phone,
  CreditCard,
  Layers,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import { SaleDao, SaleEntity, AppSettings } from '../db/roomDatabase';

interface SalesHistoryScreenProps {
  settings: AppSettings;
  cashierRole: 'ADMIN' | 'VENDEDOR';
  onRefreshData: () => void;
}

export const SalesHistoryScreen: React.FC<SalesHistoryScreenProps> = ({
  settings,
  cashierRole,
  onRefreshData
}) => {
  const [sales, setSales] = useState<SaleEntity[]>([]);
  const [dateFilter, setDateFilter] = useState<'HOY' | 'AYER' | 'TODAS'>('HOY');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);

  useEffect(() => {
    loadSales();
  }, []);

  const loadSales = async () => {
    const list = await SaleDao.getAll();
    setSales(list);
  };

  const handleDeleteSale = async (id: string) => {
    if (cashierRole !== 'ADMIN') return;
    sounds.playTap();
    await SaleDao.delete(id);
    await loadSales();
    onRefreshData();
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const filteredSales = sales.filter((s) => {
    if (dateFilter === 'HOY' && s.dateStr !== todayStr) return false;
    if (dateFilter === 'AYER' && s.dateStr !== yesterdayStr) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCustomer = s.customerName?.toLowerCase().includes(q);
      const matchItems = s.items.some((i) => i.description.toLowerCase().includes(q));
      const matchCashier = s.cashierName.toLowerCase().includes(q);
      return matchCustomer || matchItems || matchCashier;
    }
    return true;
  });

  // Calculate summary metrics
  const totalAmount = filteredSales.reduce((acc, s) => acc + s.total, 0);
  const cashTotal = filteredSales.filter((s) => s.paymentMethod === 'EFECTIVO').reduce((acc, s) => acc + s.total, 0);
  const sinpeTotal = filteredSales.filter((s) => s.paymentMethod === 'SINPE').reduce((acc, s) => acc + s.total, 0);
  const cardTotal = filteredSales.filter((s) => s.paymentMethod === 'TARJETA').reduce((acc, s) => acc + s.total, 0);
  const fiadoTotal = filteredSales.filter((s) => s.paymentMethod === 'FIADO').reduce((acc, s) => acc + s.total, 0);

  return (
    <div className="space-y-4 pb-4">
      {/* Date Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl shrink-0">
          <button
            onClick={() => setDateFilter('HOY')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              dateFilter === 'HOY'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Hoy
          </button>
          <button
            onClick={() => setDateFilter('AYER')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              dateFilter === 'AYER'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Ayer
          </button>
          <button
            onClick={() => setDateFilter('TODAS')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              dateFilter === 'TODAS'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Todas ({sales.length})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por artículo o cliente..."
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Ventas Totales
          </span>
          <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono-numbers mt-0.5">
            {settings.currencySymbol}{totalAmount.toLocaleString()}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            {filteredSales.length} transacciones
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Efectivo
          </span>
          <div className="text-base font-bold text-slate-800 dark:text-slate-200 font-mono-numbers mt-0.5">
            {settings.currencySymbol}{cashTotal.toLocaleString()}
          </div>
          <span className="text-[10px] text-slate-400">En caja</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Sinpe Móvil
          </span>
          <div className="text-base font-bold text-blue-600 dark:text-blue-400 font-mono-numbers mt-0.5">
            {settings.currencySymbol}{sinpeTotal.toLocaleString()}
          </div>
          <span className="text-[10px] text-slate-400">Transferencias</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Fiados Registrados
          </span>
          <div className="text-base font-bold text-amber-600 dark:text-amber-400 font-mono-numbers mt-0.5">
            {settings.currencySymbol}{fiadoTotal.toLocaleString()}
          </div>
          <span className="text-[10px] text-slate-400">Fin de semana</span>
        </div>
      </div>

      {/* Sales List */}
      {filteredSales.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400 shadow-sm">
          <Receipt className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-700" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No hay ventas en este período
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Las ventas registradas por voz o pedidos entregados aparecerán aquí con su detalle completo.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredSales.map((sale) => {
            const isExpanded = expandedSaleId === sale.id;
            const timeStr = new Date(sale.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            return (
              <div
                key={sale.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm space-y-2 transition-all"
              >
                <div
                  className="flex items-center justify-between gap-3 cursor-pointer select-none"
                  onClick={() => {
                    sounds.playTap();
                    setExpandedSaleId(isExpanded ? null : sale.id);
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        sale.source === 'VOZ'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                          : sale.source === 'PEDIDO_WHATSAPP'
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                      }`}
                    >
                      {sale.source === 'VOZ' ? (
                        <Mic className="w-4 h-4" />
                      ) : sale.source === 'PEDIDO_WHATSAPP' ? (
                        <MessageSquare className="w-4 h-4" />
                      ) : (
                        <Receipt className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {sale.customerName || `Venta de mostrador (${sale.items.length} arts)`}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            sale.paymentMethod === 'EFECTIVO'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : sale.paymentMethod === 'SINPE'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : sale.paymentMethod === 'TARJETA'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {sale.paymentMethod}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {timeStr}
                        </span>
                        <span>·</span>
                        <span>{sale.cashierName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-black text-slate-900 dark:text-slate-100 font-mono-numbers">
                      {settings.currencySymbol}{sale.total.toLocaleString()}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Item Breakdown */}
                {isExpanded && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs animate-in fade-in">
                    <div className="space-y-1 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl">
                      {sale.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-[11px]">
                          <span>• {item.description} (x{item.quantity})</span>
                          <span className="font-semibold font-mono-numbers">
                            {settings.currencySymbol}{item.subtotal.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 px-1">
                      <span className="text-[10px] text-slate-400">ID: {sale.id}</span>
                      {cashierRole === 'ADMIN' && (
                        <button
                          onClick={() => handleDeleteSale(sale.id)}
                          className="text-[11px] text-rose-500 hover:text-rose-600 font-semibold flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Eliminar registro
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
