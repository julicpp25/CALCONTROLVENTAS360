import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  ClipboardPaste,
  Plus,
  CheckCircle2,
  Circle,
  Share2,
  Phone,
  Clock,
  Sparkles,
  ShoppingBag,
  Trash2,
  Edit2,
  ChevronRight,
  ArrowLeft,
  Check
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import {
  parseWhatsAppOrderText,
  formatWhatsAppOrderReceipt,
  openWhatsApp
} from '../utils/whatsappHelper';
import {
  OrderDao,
  SaleDao,
  FiadoDao,
  OrderEntity,
  OrderChecklistItem,
  AppSettings
} from '../db/roomDatabase';

interface WhatsAppOrdersScreenProps {
  settings: AppSettings;
  cashierRole: 'ADMIN' | 'VENDEDOR';
  cashierName: string;
  onRefreshData: () => void;
}

export const WhatsAppOrdersScreen: React.FC<WhatsAppOrdersScreenProps> = ({
  settings,
  cashierRole,
  cashierName,
  onRefreshData
}) => {
  const [orders, setOrders] = useState<OrderEntity[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderEntity | null>(null);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [pastedText, setPastedText] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'PENDIENTES' | 'LISTOS'>('PENDIENTES');

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    const list = await OrderDao.getAll();
    setOrders(list);
    if (selectedOrder) {
      const updated = list.find((o) => o.id === selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    }
  };

  const sampleMessages = [
    {
      label: 'Ejemplo 1: Doña María',
      text: `Hola doña María, me alista por favor:
- 2 kg de papa blanca
- 1 piña madura
- 1 kg de tomates
- 3 plátanos verdes
- 1 bolsa de arroz 1kg
- 1 litro de leche
Pago contra entrega en efectivo, gracias!`
    },
    {
      label: 'Ejemplo 2: Fiado Don Carlos',
      text: `Buenas tardes! Por favor me alista esto para recoger a las 5:
- 2 kilos cebolla morada
- 3 aguacates hass
- 1 sandía mediana
- 1/2 kg de queso tierno
Me lo apunta fiado para el sábado por favor.
Soy Carlos Valverde`
    }
  ];

  const handleCreateOrderFromPaste = async () => {
    if (!pastedText.trim()) return;
    sounds.playTap();

    const parsed = parseWhatsAppOrderText(pastedText);
    const total = parsed.items.reduce((sum, item) => sum + item.subtotal, 0);

    const newOrder: OrderEntity = {
      id: `order-${Date.now()}`,
      createdAt: new Date().toISOString(),
      customerName: parsed.customerName,
      customerPhone: parsed.customerPhone,
      rawWhatsAppText: pastedText,
      items: parsed.items,
      status: 'EN_ALISTADO',
      paymentStatus: parsed.paymentStatus,
      paymentMethod: parsed.paymentStatus === 'FIADO_FIN_DE_SEMANA' ? 'FIADO' : 'EFECTIVO',
      totalAmount: total,
      deliveryNotes: parsed.deliveryNotes,
      dueDateLabel: parsed.paymentStatus === 'FIADO_FIN_DE_SEMANA' ? 'Fin de semana (Sábado)' : undefined
    };

    await OrderDao.insertOrUpdate(newOrder);
    sounds.playCashRegister();
    setPastedText('');
    setShowImportModal(false);
    await loadOrders();
    setSelectedOrder(newOrder);
    onRefreshData();
  };

  const handleToggleItemPacked = async (itemId: string) => {
    if (!selectedOrder) return;
    sounds.playCheck();

    const updatedItems = selectedOrder.items.map((i) => {
      if (i.id === itemId) {
        return { ...i, isPacked: !i.isPacked };
      }
      return i;
    });

    const allPacked = updatedItems.every((i) => i.isPacked);
    const updatedOrder: OrderEntity = {
      ...selectedOrder,
      items: updatedItems,
      status: allPacked ? 'LISTO' : 'EN_ALISTADO'
    };

    await OrderDao.insertOrUpdate(updatedOrder);
    setSelectedOrder(updatedOrder);
    await loadOrders();
  };

  const handleUpdateItemPrice = async (itemId: string, newUnitPrice: number) => {
    if (!selectedOrder) return;
    const updatedItems = selectedOrder.items.map((i) => {
      if (i.id === itemId) {
        return {
          ...i,
          unitPrice: newUnitPrice,
          subtotal: Math.round(newUnitPrice * (parseFloat(i.quantityText.replace(',', '.')) || 1))
        };
      }
      return i;
    });

    const newTotal = updatedItems.reduce((acc, i) => acc + i.subtotal, 0);
    const updatedOrder: OrderEntity = {
      ...selectedOrder,
      items: updatedItems,
      totalAmount: newTotal
    };

    await OrderDao.insertOrUpdate(updatedOrder);
    setSelectedOrder(updatedOrder);
    await loadOrders();
  };

  const handleTogglePaymentStatus = async (status: 'PAGADO' | 'FIADO_FIN_DE_SEMANA') => {
    if (!selectedOrder) return;
    sounds.playTap();

    const updatedOrder: OrderEntity = {
      ...selectedOrder,
      paymentStatus: status,
      paymentMethod: status === 'FIADO_FIN_DE_SEMANA' ? 'FIADO' : 'EFECTIVO',
      dueDateLabel: status === 'FIADO_FIN_DE_SEMANA' ? 'Fin de semana (Sábado)' : undefined
    };

    await OrderDao.insertOrUpdate(updatedOrder);
    setSelectedOrder(updatedOrder);
    await loadOrders();
  };

  const handleShareToWhatsApp = () => {
    if (!selectedOrder) return;
    sounds.playTap();
    const message = formatWhatsAppOrderReceipt(selectedOrder, settings);
    openWhatsApp(selectedOrder.customerPhone, message);
  };

  const handleFinalizeAndDeliver = async () => {
    if (!selectedOrder) return;
    sounds.playCashRegister();

    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Record in SaleDao
    await SaleDao.insert({
      id: `sale-order-${selectedOrder.id}`,
      createdAt: new Date().toISOString(),
      dateStr: todayStr,
      items: selectedOrder.items.map((i) => ({
        id: i.id,
        description: `${i.name} (${i.quantityText})`,
        quantity: parseFloat(i.quantityText.replace(',', '.')) || 1,
        unitPrice: i.unitPrice,
        subtotal: i.subtotal
      })),
      total: selectedOrder.totalAmount,
      paymentMethod: selectedOrder.paymentStatus === 'FIADO_FIN_DE_SEMANA' ? 'FIADO' : (selectedOrder.paymentMethod || 'EFECTIVO'),
      cashierRole: cashierRole,
      cashierName: cashierName,
      customerName: selectedOrder.customerName,
      customerPhone: selectedOrder.customerPhone,
      source: 'PEDIDO_WHATSAPP',
      notes: selectedOrder.paymentStatus === 'FIADO_FIN_DE_SEMANA' ? 'Fiado de pedido WhatsApp a fin de semana' : 'Pedido WhatsApp entregado'
    });

    // 2. If Fiado, record in FiadoDao
    if (selectedOrder.paymentStatus === 'FIADO_FIN_DE_SEMANA') {
      await FiadoDao.insertOrUpdate({
        id: `fiado-order-${selectedOrder.id}`,
        customerName: selectedOrder.customerName,
        customerPhone: selectedOrder.customerPhone,
        originalOrderId: selectedOrder.id,
        createdAt: new Date().toISOString(),
        dueDate: 'Fin de semana (Sábado)',
        originalAmount: selectedOrder.totalAmount,
        remainingAmount: selectedOrder.totalAmount,
        status: 'PENDIENTE',
        notes: `Pedido WhatsApp alistado: ${selectedOrder.items.map((i) => i.name).join(', ')}`,
        payments: []
      });
    }

    // 3. Update order status to ENTREGADO
    const completedOrder: OrderEntity = {
      ...selectedOrder,
      status: 'ENTREGADO'
    };
    await OrderDao.insertOrUpdate(completedOrder);
    setSelectedOrder(null);
    await loadOrders();
    onRefreshData();
  };

  const handleDeleteOrder = async (orderId: string) => {
    sounds.playTap();
    await OrderDao.delete(orderId);
    if (selectedOrder?.id === orderId) {
      setSelectedOrder(null);
    }
    await loadOrders();
    onRefreshData();
  };

  // Filter orders
  const pendingOrders = orders.filter((o) => o.status !== 'ENTREGADO');
  const deliveredOrders = orders.filter((o) => o.status === 'ENTREGADO');
  const displayedOrders = activeTab === 'PENDIENTES' ? pendingOrders : deliveredOrders;

  // Render detail view (Alistado de Bolsas checklist)
  if (selectedOrder) {
    const packedCount = selectedOrder.items.filter((i) => i.isPacked).length;
    const totalCount = selectedOrder.items.length;
    const progressPercent = totalCount > 0 ? Math.round((packedCount / totalCount) * 100) : 0;
    const isFiado = selectedOrder.paymentStatus === 'FIADO_FIN_DE_SEMANA';

    return (
      <div className="space-y-4 pb-4">
        {/* Top bar with back button */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              sounds.playTap();
              setSelectedOrder(null);
            }}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a pedidos
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDeleteOrder(selectedOrder.id)}
              className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
              title="Eliminar pedido"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Customer & Bag Status Banner */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {selectedOrder.customerName}
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    selectedOrder.status === 'LISTO'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {selectedOrder.status === 'LISTO' ? 'Bolsa Lista' : 'En Alistado'}
                </span>
              </div>
              {selectedOrder.customerPhone && (
                <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{selectedOrder.customerPhone}</span>
                </div>
              )}
              {selectedOrder.deliveryNotes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                  📌 {selectedOrder.deliveryNotes}
                </p>
              )}
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Bolsa</span>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono-numbers">
                {settings.currencySymbol}{selectedOrder.totalAmount.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Packing Progress Bar */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-700 dark:text-slate-300">
                Alistado de bolsas ({packedCount} de {totalCount} listos)
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {progressPercent}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Packing Checklist Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Checklist de Productos
            </span>
            <span className="text-[11px] text-slate-400">Marque al meter a la bolsa</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {selectedOrder.items.map((item) => (
              <div
                key={item.id}
                onClick={() => handleToggleItemPacked(item.id)}
                className={`py-3 flex items-center justify-between gap-3 cursor-pointer select-none transition-colors rounded-xl px-2 ${
                  item.isPacked
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 ${
                      item.isPacked
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'border-2 border-slate-300 dark:border-slate-600 text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>

                  <div className="min-w-0">
                    <div
                      className={`text-xs font-bold ${
                        item.isPacked
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Cant: <span className="font-semibold">{item.quantityText}</span>
                    </div>
                  </div>
                </div>

                {/* Subtotal & Price Adjust */}
                <div
                  className="flex items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="number"
                    value={item.unitPrice}
                    onChange={(e) => handleUpdateItemPrice(item.id, parseFloat(e.target.value) || 0)}
                    aria-label={`Precio unitario de ${item.name}`}
                    className="w-20 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-right font-mono-numbers focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono-numbers w-16 text-right">
                    {settings.currencySymbol}{item.subtotal.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Status Segmented Control (Pagado vs Fiado) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Estado de Pago
            </span>
            <span
              className={`text-xs font-bold ${
                isFiado ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {isFiado ? '📝 Cuenta Fiada (Fin de semana)' : '🟢 Pagado / Contraentrega'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              onClick={() => handleTogglePaymentStatus('PAGADO')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                !isFiado
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              🟢 Pagado / Efectivo
            </button>
            <button
              onClick={() => handleTogglePaymentStatus('FIADO_FIN_DE_SEMANA')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                isFiado
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              📝 Fiado Fin de Semana
            </button>
          </div>
        </div>

        {/* Bottom Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            onClick={handleShareToWhatsApp}
            className="h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-700/20 active:scale-95 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>Enviar por WhatsApp</span>
          </button>

          <button
            onClick={handleFinalizeAndDeliver}
            className="h-14 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Entregar y Cerrar</span>
          </button>
        </div>
      </div>
    );
  }

  // Render orders list view
  return (
    <div className="space-y-4 pb-4">
      {/* Header action strip */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setActiveTab('PENDIENTES')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'PENDIENTES'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Por Alistar ({pendingOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('LISTOS')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'LISTOS'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Entregados ({deliveredOrders.length})
          </button>
        </div>

        <button
          onClick={() => {
            sounds.playTap();
            setShowImportModal(true);
          }}
          className="h-10 px-3.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-700/20 active:scale-95 transition-all"
        >
          <ClipboardPaste className="w-4 h-4" />
          <span>Pegar Pedido WhatsApp</span>
        </button>
      </div>

      {/* Orders List */}
      {displayedOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400 shadow-sm">
          <MessageSquare className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-700" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No hay pedidos {activeTab === 'PENDIENTES' ? 'pendientes' : 'entregados'}
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Copie un mensaje de WhatsApp que le enviaron sus clientes y toque el botón verde "Pegar Pedido WhatsApp".
          </p>
          <button
            onClick={() => {
              sounds.playTap();
              setShowImportModal(true);
            }}
            className="mt-4 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold border border-emerald-200 dark:border-emerald-800"
          >
            Probar importador ahora
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedOrders.map((order) => {
            const packedCount = order.items.filter((i) => i.isPacked).length;
            const totalCount = order.items.length;
            const isFiado = order.paymentStatus === 'FIADO_FIN_DE_SEMANA';

            return (
              <div
                key={order.id}
                onClick={() => {
                  sounds.playTap();
                  setSelectedOrder(order);
                }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-emerald-500/50 cursor-pointer transition-all active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {order.customerName}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          order.status === 'ENTREGADO'
                            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : order.status === 'LISTO'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {order.status === 'ENTREGADO'
                          ? 'Entregado'
                          : order.status === 'LISTO'
                          ? 'Bolsa Lista'
                          : 'En Alistado'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                      <span>{totalCount} productos ({packedCount} alistados)</span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          isFiado ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'
                        }`}
                      >
                        {isFiado ? 'Fiado fin de semana' : 'Pagado'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-1">
                      {order.items.map((i) => `${i.name} (${i.quantityText})`).join(' · ')}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-slate-900 dark:text-slate-100 font-mono-numbers">
                      {settings.currencySymbol}{order.totalAmount.toLocaleString()}
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300 dark:text-slate-600 ml-auto mt-2" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            {/* Grab bar */}
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <ClipboardPaste className="w-5 h-5 text-emerald-600" />
                  Importador de Pedidos WhatsApp
                </h3>
                <p className="text-xs text-slate-500">
                  Pegue el mensaje tal cual lo mandó el cliente por WhatsApp
                </p>
              </div>
            </div>

            {/* Quick sample chips */}
            <div className="mb-3">
              <span className="text-[11px] text-slate-400 font-semibold uppercase block mb-1.5">
                Probar con pedido de ejemplo:
              </span>
              <div className="flex gap-2">
                {sampleMessages.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPastedText(s.text);
                    }}
                    className="text-xs font-semibold px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-300 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Large text area */}
            <div className="mb-4">
              <textarea
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Pegue aquí el texto de WhatsApp...
Ejemplo:
Hola, me alista:
- 2 kg de papa
- 1 kg de cebolla
- 3 plátanos
- 1 sandía
Me lo deja fiado para el sábado..."
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreateOrderFromPaste}
                disabled={!pastedText.trim()}
                className="flex-2 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-2 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                Crear Checklist de Alistado
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
