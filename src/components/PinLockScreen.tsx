import React, { useState } from 'react';
import { ShieldCheck, UserCheck, Delete, Store, Sparkles } from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import { AppSettings } from '../db/roomDatabase';

interface PinLockScreenProps {
  settings: AppSettings;
  onSuccess: (role: 'ADMIN' | 'VENDEDOR', name: string) => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({ settings, onSuccess }) => {
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);

  const handleKeyPress = (digit: string) => {
    sounds.playTap();
    if (pin.length >= 4) return;
    const newPin = pin + digit;
    setPin(newPin);
    setErrorMsg('');

    if (newPin.length === 4) {
      validatePin(newPin);
    }
  };

  const handleDelete = () => {
    sounds.playTap();
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleClear = () => {
    sounds.playTap();
    setPin('');
    setErrorMsg('');
  };

  const validatePin = (inputPin: string) => {
    if (inputPin === settings.adminPin) {
      sounds.playCashRegister();
      onSuccess('ADMIN', 'Administrador (Doña Rosa)');
    } else if (inputPin === settings.vendedorPin) {
      sounds.playTap();
      onSuccess('VENDEDOR', 'Vendedor (Juan)');
    } else {
      // Failed PIN
      setIsShaking(true);
      setErrorMsg('PIN incorrecto. Intente de nuevo.');
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
      }, 600);
    }
  };

  const quickLogin = (role: 'ADMIN' | 'VENDEDOR') => {
    sounds.playTap();
    if (role === 'ADMIN') {
      setPin(settings.adminPin);
      validatePin(settings.adminPin);
    } else {
      setPin(settings.vendedorPin);
      validatePin(settings.vendedorPin);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col justify-between p-6 select-none max-w-md mx-auto">
      {/* Top Brand Header */}
      <div className="pt-8 text-center">
        <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950/50">
          <Store className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-white">{settings.storeName}</h1>
        <p className="text-xs text-emerald-400/90 font-medium mt-1">
          Verdulería · Frutería · Abarrotes
        </p>
        <p className="text-xs text-slate-400 mt-2">
          Ingrese su código PIN de 4 dígitos para ingresar
        </p>
      </div>

      {/* PIN Dots Indicator */}
      <div className="my-6 text-center">
        <div
          className={`flex items-center justify-center gap-4 transition-transform ${
            isShaking ? 'translate-x-2 animate-bounce text-rose-500' : ''
          }`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = index < pin.length;
            return (
              <div
                key={index}
                className={`w-4 h-4 rounded-full transition-all duration-200 ${
                  isFilled
                    ? 'bg-emerald-400 scale-125 shadow-md shadow-emerald-500/50 ring-2 ring-emerald-300'
                    : 'bg-slate-700 border border-slate-600'
                }`}
              />
            );
          })}
        </div>

        {errorMsg ? (
          <p className="text-xs text-rose-400 font-medium mt-4 transition-all">{errorMsg}</p>
        ) : (
          <div className="flex items-center justify-center gap-3 mt-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Admin: {settings.adminPin}
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> Vendedor: {settings.vendedorPin}
            </span>
          </div>
        )}
      </div>

      {/* Numeric Keypad */}
      <div className="w-full max-w-xs mx-auto">
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handleKeyPress(digit)}
              className="h-16 rounded-2xl bg-slate-800/90 hover:bg-slate-700/80 active:bg-emerald-600/50 active:scale-95 text-2xl font-semibold text-slate-100 transition-all flex items-center justify-center shadow border border-slate-700/60"
            >
              {digit}
            </button>
          ))}
          <button
            onClick={handleClear}
            className="h-16 rounded-2xl bg-slate-800/50 hover:bg-slate-800 text-xs font-medium text-slate-400 active:scale-95 transition-all flex items-center justify-center border border-slate-800"
          >
            LIMPIAR
          </button>
          <button
            onClick={() => handleKeyPress('0')}
            className="h-16 rounded-2xl bg-slate-800/90 hover:bg-slate-700/80 active:bg-emerald-600/50 active:scale-95 text-2xl font-semibold text-slate-100 transition-all flex items-center justify-center shadow border border-slate-700/60"
          >
            0
          </button>
          <button
            onClick={handleDelete}
            aria-label="Borrar dígito"
            className="h-16 rounded-2xl bg-slate-800/50 hover:bg-slate-800 text-slate-400 active:scale-95 transition-all flex items-center justify-center border border-slate-800"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        {/* Quick Testing Access Row */}
        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-center gap-2">
          <button
            onClick={() => quickLogin('ADMIN')}
            className="flex-1 py-2 px-3 text-xs font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded-xl border border-amber-500/30 transition-colors flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Entrar como Admin
          </button>
          <button
            onClick={() => quickLogin('VENDEDOR')}
            className="flex-1 py-2 px-3 text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-500/30 transition-colors flex items-center justify-center gap-1.5"
          >
            <UserCheck className="w-3.5 h-3.5" />
            Entrar como Vendedor
          </button>
        </div>
      </div>

      <div className="text-center text-[11px] text-slate-500 pt-4 flex items-center justify-center gap-1">
        <Sparkles className="w-3 h-3 text-emerald-400" />
        Sistema Android Room Database Offline
      </div>
    </div>
  );
};
