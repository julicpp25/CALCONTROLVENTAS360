import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Plus,
  Trash2,
  CheckCircle2,
  Volume2,
  DollarSign,
  ArrowRight,
  Layers,
  Sparkles,
  RefreshCw,
  ShoppingBag,
  CreditCard,
  Banknote,
  Send
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds, speakSpanish, parseSpanishSpokenAmount } from '../utils/audioAndVoice';
import { SaleDao, FiadoDao, SaleEntity, SaleItemEntity, AppSettings } from '../db/roomDatabase';

interface VoiceFastSalesScreenProps {
  settings: AppSettings;
  cashierRole: 'ADMIN' | 'VENDEDOR';
  cashierName: string;
  onSaleSaved: () => void;
  onSwitchToFiados: () => void;
}

// Window speech recognition types
interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: () => void;
  onstart: () => void;
}

export const VoiceFastSalesScreen: React.FC<VoiceFastSalesScreenProps> = ({
  settings,
  cashierRole,
  cashierName,
  onSaleSaved,
  onSwitchToFiados
}) => {
  const [items, setItems] = useState<SaleItemEntity[]>([]);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [transcriptLive, setTranscriptLive] = useState<string>('');
  const [micError, setMicError] = useState<string>('');
  const [customInput, setCustomInput] = useState<string>('');
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [selectedPayment, setSelectedPayment] = useState<'EFECTIVO' | 'SINPE' | 'TARJETA' | 'FIADO'>('EFECTIVO');
  const [fiadoCustomerName, setFiadoCustomerName] = useState<string>('');
  const [fiadoCustomerPhone, setFiadoCustomerPhone] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastAnnouncedTotal, setLastAnnouncedTotal] = useState<number | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition() as SpeechRecognitionInstance;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'es-ES'; // Spanish

        recognition.onstart = () => {
          setIsListening(true);
          setMicError('');
          sounds.playMicOn();
        };

        recognition.onresult = (event: any) => {
          const resultsLength = event.results.length;
          const current = event.results[resultsLength - 1];
          const transcript = current[0].transcript;
          setTranscriptLive(transcript);

          if (current.isFinal) {
            handleSpokenPhrase(transcript);
          }
        };

        recognition.onerror = (event: any) => {
          if (event.error !== 'no-speech') {
            setMicError(`Micrófono: ${event.error === 'not-allowed' ? 'Permiso denegado por el navegador' : event.error}`);
            setIsListening(false);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      } catch (err) {
        console.warn('SpeechRecognition init error:', err);
      }
    } else {
      setMicError('El navegador no soporta reconocimiento nativo Web Speech. Puede usar los botones rápidos o escribir montos.');
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, []);

  const toggleListening = () => {
    sounds.playTap();
    if (!recognitionRef.current) {
      setMicError('Reconocimiento por voz no disponible en este dispositivo. Pruebe los botones táctiles o el simulador.');
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current.stop();
        sounds.playMicOff();
      } catch {}
      setIsListening(false);
    } else {
      try {
        setTranscriptLive('');
        setMicError('');
        recognitionRef.current.start();
      } catch (e: any) {
        setMicError('Error al iniciar micrófono. Toque los botones rápidos para registrar.');
        setIsListening(false);
      }
    }
  };

  // Process a phrase spoken or inputted
  const handleSpokenPhrase = (phrase: string) => {
    const result = parseSpanishSpokenAmount(phrase);

    if (result.isSumTrigger) {
      // User said "sumar", "total", "cobrar"
      triggerSumAndCheckout();
      return;
    }

    if (result.amount !== null && result.amount > 0) {
      sounds.playCheck();
      const newItem: SaleItemEntity = {
        id: `item-${Date.now()}-${items.length + 1}`,
        description: result.label || `Monto ${items.length + 1}`,
        quantity: 1,
        unitPrice: result.amount,
        subtotal: result.amount
      };
      setItems((prev) => [...prev, newItem]);
      setTranscriptLive(`✅ Añadido: ${result.label} (${settings.currencySymbol}${result.amount.toLocaleString()})`);
    } else {
      setTranscriptLive(`Escuchado: "${phrase}" (No se detectó monto numérico)`);
    }
  };

  const addItemManual = (amount: number, label: string) => {
    sounds.playTap();
    const newItem: SaleItemEntity = {
      id: `item-${Date.now()}-${items.length + 1}`,
      description: label,
      quantity: 1,
      unitPrice: amount,
      subtotal: amount
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleCustomInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    handleSpokenPhrase(customInput);
    setCustomInput('');
  };

  const removeItem = (id: string) => {
    sounds.playTap();
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCurrentTicket = () => {
    sounds.playTap();
    setItems([]);
    setTranscriptLive('');
  };

  const totalTicket = items.reduce((sum, item) => sum + item.subtotal, 0);

  // Trigger calculation, payment modal and finalize
  const triggerSumAndCheckout = () => {
    if (items.length === 0) {
      speakSpanish('No hay artículos agregados para sumar.');
      return;
    }
    sounds.playTap();
    setShowPaymentModal(true);
  };

  const confirmSale = async () => {
    if (items.length === 0) return;
    setIsSaving(true);

    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const newSaleId = `sale-${Date.now()}`;

      const sale: SaleEntity = {
        id: newSaleId,
        createdAt: new Date().toISOString(),
        dateStr: todayStr,
        items: items,
        total: totalTicket,
        paymentMethod: selectedPayment,
        cashierRole: cashierRole,
        cashierName: cashierName,
        customerName: selectedPayment === 'FIADO' ? fiadoCustomerName || 'Cliente regular' : undefined,
        customerPhone: selectedPayment === 'FIADO' ? fiadoCustomerPhone : undefined,
        source: 'VOZ',
        notes: selectedPayment === 'FIADO' ? 'Fiado anotado a fin de semana' : undefined
      };

      // Save to Room Database
      await SaleDao.insert(sale);

      // If Fiado, insert into Fiados table
      if (selectedPayment === 'FIADO') {
        await FiadoDao.insertOrUpdate({
          id: `fiado-${Date.now()}`,
          customerName: fiadoCustomerName || 'Cliente sin nombre',
          customerPhone: fiadoCustomerPhone || '',
          originalSaleId: newSaleId,
          createdAt: new Date().toISOString(),
          dueDate: 'Fin de semana (Sábado)',
          originalAmount: totalTicket,
          remainingAmount: totalTicket,
          status: 'PENDIENTE',
          notes: `Venta por voz: ${items.map((i) => i.description).join(', ')}`,
          payments: []
        });
      }

      // Play cha-ching & trigger confetti
      sounds.playCashRegister();
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 }
      });

      // TTS Spanish Announcement
      const formattedTotal = totalTicket.toLocaleString();
      const currencyWord = settings.currencySymbol === '₡' ? 'colones' : settings.currencySymbol === '$' ? 'dólares' : 'pesos';
      const announcement = `Total de la venta: ${formattedTotal} ${currencyWord}. Venta guardada con éxito por ${cashierRole === 'ADMIN' ? 'Administrador' : 'Vendedor'}.`;

      setLastAnnouncedTotal(totalTicket);
      await speakSpanish(announcement);

      // Reset ticket
      setItems([]);
      setShowPaymentModal(false);
      setFiadoCustomerName('');
      setFiadoCustomerPhone('');
      setSelectedPayment('EFECTIVO');
      onSaleSaved();
    } catch (err) {
      console.error('Error saving sale:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-140px)] justify-between pb-4">
      {/* Voice Status & Live Waveform Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm mb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleListening}
              className={`relative w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${
                isListening
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30 scale-105'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-700/20 active:scale-95'
              }`}
              title={isListening ? 'Detener micrófono' : 'Iniciar escucha por voz'}
            >
              {isListening && (
                <span className="absolute inset-0 rounded-2xl bg-rose-400 animate-ping opacity-30" />
              )}
              {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  {isListening ? 'Escuchando en vivo...' : 'Micrófono en pausa'}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  Español (ES/CR/MX)
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Diga montos: <i>"papa mil doscientos"</i>, <i>"dos con cincuenta"</i>. Luego diga <b>"sumar"</b>.
              </p>
            </div>
          </div>

          {items.length > 0 && (
            <button
              onClick={clearCurrentTicket}
              className="text-xs text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1"
              title="Limpiar cuenta actual"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Limpiar
            </button>
          )}
        </div>

        {/* Live speech feedback string */}
        {(transcriptLive || micError) && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
            {micError ? (
              <span className="text-amber-600 dark:text-amber-400 font-medium">⚠️ {micError}</span>
            ) : (
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="font-medium italic truncate">{transcriptLive}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick simulator / text voice box */}
        <form onSubmit={handleCustomInputSubmit} className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="O escriba frase (ej: 'tomate 1100' o 'sumar')..."
            className="flex-1 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
          >
            <Send className="w-3 h-3" />
            Ingresar
          </button>
        </form>
      </div>

      {/* Quick Fast-Tap buttons for rapid grocery counter additions */}
      <div className="mb-3">
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
          Montos frecuentes (Toque para probar rápido)
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[
            { label: 'Papa 2kg', amount: 2400 },
            { label: 'Tomate 1kg', amount: 1100 },
            { label: 'Plátanos', amount: 750 },
            { label: 'Cebolla 1kg', amount: 1200 },
            { label: 'Aguacates', amount: 1800 },
            { label: 'Culantro', amount: 650 },
          ].map((btn, idx) => (
            <button
              key={idx}
              onClick={() => addItemManual(btn.amount, btn.label)}
              className="py-2 px-2.5 bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200/80 dark:border-emerald-800/80 rounded-xl text-left transition-all active:scale-95"
            >
              <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">{btn.label}</div>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-mono-numbers">
                {settings.currencySymbol}{btn.amount.toLocaleString()}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Current Ticket Items List */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm mb-4 min-h-[160px] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Artículos en cuenta ({items.length})
            </span>
            <span className="text-[11px] text-slate-400">
              Cajero: <span className="font-semibold text-slate-700 dark:text-slate-300">{cashierName}</span>
            </span>
          </div>

          {items.length === 0 ? (
            <div className="py-8 text-center text-slate-400">
              <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
              <p className="text-xs font-medium">La cuenta está vacía</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Toque el micrófono y cante los precios de los productos
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[220px] overflow-y-auto">
              {items.map((item, idx) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 group">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-500 flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {item.description}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono-numbers">
                      {settings.currencySymbol}{item.subtotal.toLocaleString()}
                    </span>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-slate-300 hover:text-rose-500 p-1 rounded-lg transition-colors"
                      title="Eliminar artículo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Subtotal Ribbon */}
        {items.length > 0 && (
          <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Subtotal en pantalla</span>
            <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 font-mono-numbers">
              {settings.currencySymbol}{totalTicket.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Big Action Buttons - Material 3 Style */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={toggleListening}
          className={`h-14 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 ${
            isListening
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-slate-800 hover:bg-slate-700 text-white'
          }`}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          {isListening ? 'Detener Voz' : 'Dictar Montos'}
        </button>

        <button
          onClick={triggerSumAndCheckout}
          disabled={items.length === 0}
          className={`h-14 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 ${
            items.length > 0
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 ring-2 ring-emerald-400/50'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Sumar & Cobrar</span>
          {items.length > 0 && (
            <span className="ml-1 font-mono-numbers bg-emerald-700 px-2 py-0.5 rounded-lg text-xs">
              {settings.currencySymbol}{totalTicket.toLocaleString()}
            </span>
          )}
        </button>
      </div>

      {/* Payment Method / Fiado Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Grab bar */}
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Cobro de Venta Rápida
                </h3>
                <p className="text-xs text-slate-500">
                  Seleccione el método de pago y anuncie por voz
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">Total</span>
                <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono-numbers">
                  {settings.currencySymbol}{totalTicket.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Payment Method Selector Grid */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <button
                type="button"
                onClick={() => setSelectedPayment('EFECTIVO')}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                  selectedPayment === 'EFECTIVO'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-400/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Banknote className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-1" />
                <div>
                  <div className="text-xs font-bold">Efectivo</div>
                  <div className="text-[10px] text-slate-500">En gaveta</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment('SINPE')}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                  selectedPayment === 'SINPE'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 ring-2 ring-blue-400/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Smartphone className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-1" />
                <div>
                  <div className="text-xs font-bold">Sinpe Móvil</div>
                  <div className="text-[10px] text-slate-500">{settings.sinpeNumber}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment('TARJETA')}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                  selectedPayment === 'TARJETA'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 ring-2 ring-indigo-400/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <CreditCard className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-1" />
                <div>
                  <div className="text-xs font-bold">Tarjeta</div>
                  <div className="text-[10px] text-slate-500">Datáfono</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment('FIADO')}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                  selectedPayment === 'FIADO'
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 ring-2 ring-amber-400/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Layers className="w-5 h-5 text-amber-600 dark:text-amber-400 mb-1" />
                <div>
                  <div className="text-xs font-bold">Fiado a Fin de Semana</div>
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Anotar en cuenta</div>
                </div>
              </button>
            </div>

            {/* If Fiado is selected, ask for customer details */}
            {selectedPayment === 'FIADO' && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 mb-4 space-y-2.5">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Datos del Cliente (Cuenta por Cobrar)
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    Nombre del cliente / Vecino *
                  </label>
                  <input
                    type="text"
                    value={fiadoCustomerName}
                    onChange={(e) => setFiadoCustomerName(e.target.value)}
                    placeholder="Ej: Doña Carmen (Casa esquinera)"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    Teléfono WhatsApp (opcional para cobrarle)
                  </label>
                  <input
                    type="tel"
                    value={fiadoCustomerPhone}
                    onChange={(e) => setFiadoCustomerPhone(e.target.value)}
                    placeholder="Ej: 8888-1234"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={confirmSale}
                disabled={isSaving || (selectedPayment === 'FIADO' && !fiadoCustomerName.trim())}
                className="flex-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <Volume2 className="w-4 h-4" />
                {isSaving ? 'Guardando...' : 'Guardar y Anunciar por Voz'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Simple smartphone SVG component to avoid missing lucide icon
function Smartphone(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}
