import { useState, useMemo, useEffect } from "react";
import { calculateQuote } from "@/lib/casitas";
import { useCasitas } from "@/lib/rates";
import { useServerFn } from "@tanstack/react-start";
import { sendGuestEmailFn } from "@/lib/guest-messages.functions";
import { createAdminReservation, getHolidays, recordReservationPayment } from "@/lib/supabase-pms";
import { addDaysISO, limaTodayISO } from "@/lib/stay-dates";
import { X, CalendarPlus, UserCheck, CreditCard } from "lucide-react";
import type { PaymentMethod } from "@/types/pms";

interface ManualBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialCasitaId?: string;
  initialDate?: string;
}

export function ManualBookingModal({
  isOpen,
  onClose,
  onSuccess,
  initialCasitaId,
  initialDate,
}: ManualBookingModalProps) {
  const casitas = useCasitas({ includeInactive: true });
  const sendConfirmation = useServerFn(sendGuestEmailFn);
  const [casitaId, setCasitaId] = useState(initialCasitaId || casitas[0].id);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [checkIn, setCheckIn] = useState(initialDate || limaTodayISO());
  const [checkOut, setCheckOut] = useState(addDaysISO(initialDate || limaTodayISO(), 1));
  const [guestsCount, setGuestsCount] = useState(2);
  const [depositAmount, setDepositAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("yape");
  const [transactionRef, setTransactionRef] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [holidays, setHolidays] = useState<Set<string>>(() => new Set());

  // Al abrir: formulario limpio con la casita y fecha de la celda elegida.
  useEffect(() => {
    if (!isOpen) return;
    const start = initialDate || limaTodayISO();
    setCasitaId(initialCasitaId || casitas[0].id);
    setGuestName("");
    setGuestPhone("");
    setGuestEmail("");
    setCheckIn(start);
    setCheckOut(addDaysISO(start, 1));
    setGuestsCount(2);
    setDepositAmount(0);
    setPaymentMethod("yape");
    setTransactionRef("");
    setNotes("");
    setError(null);
    setLoading(false);
    getHolidays().then(setHolidays);
  }, [isOpen, initialCasitaId, initialDate]);

  const selectedCasita = useMemo(
    () => casitas.find((c) => c.id === casitaId) || casitas[0],
    [casitaId, casitas],
  );

  // No permitir más huéspedes que la capacidad de la casita elegida.
  useEffect(() => {
    if (guestsCount > selectedCasita.maxGuests) setGuestsCount(selectedCasita.maxGuests);
  }, [selectedCasita, guestsCount]);

  const quote = useMemo(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      return { nights: 0, total: 0, suggestedDeposit: 0 };
    }
    return calculateQuote(selectedCasita, checkIn, checkOut, guestsCount, holidays);
  }, [selectedCasita, checkIn, checkOut, guestsCount, holidays]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkOut <= checkIn) {
      setError("La fecha de check-out debe ser posterior al check-in.");
      return;
    }
    const paid = Number(depositAmount) || 0;
    if (paid < 0) {
      setError("El monto abonado no puede ser negativo.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Reserva: la base comprueba que las fechas estén libres y genera el código.
      const { reservationCode } = await createAdminReservation({
        casitaId,
        guestName,
        guestPhone,
        guestEmail,
        checkIn,
        checkOut,
        guestsCount,
        totalPrice: quote.total,
        source: "admin_manual",
        notes,
      });

      // 2. Adelanto (opcional). El trigger actualiza lo pagado y confirma la reserva.
      if (paid > 0) {
        try {
          await recordReservationPayment({
            reservationId: reservationCode,
            amount: paid,
            paymentType: paid >= quote.total ? "pago_total" : "adelanto_50",
            paymentMethod,
            transactionRef: transactionRef.trim() || undefined,
            notes: "Adelanto inicial al crear reserva manual",
          });
          if (guestEmail.trim()) {
            sendConfirmation({
              data: { reservationId: reservationCode, kind: "confirmacion" },
            }).catch(() => {});
          }
        } catch (payErr: any) {
          onSuccess();
          setError(
            `La reserva ${reservationCode} se creó, pero el pago no se registró: ${payErr?.message}. Regístralo desde el detalle de la reserva.`,
          );
          setLoading(false);
          return;
        }
      }

      setLoading(false);
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Error al crear la reserva.");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-[#1B1917]/10 w-full max-w-xl shadow-2xl p-6 md:p-8 space-y-6 max-h-[90vh] overflow-y-auto relative">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 text-[#6b6358] hover:text-[#1B1917] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-800 text-[#7a5d26] flex items-center justify-center rounded">
            <CalendarPlus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-2xl text-[#1B1917]">Nueva Reserva Manual</h3>
            <p className="text-xs text-[#6B635A]">
              Registra reservas recibidas por teléfono, WhatsApp o presencial.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
              Casita
            </label>
            <select
              value={casitaId}
              onChange={(e) => setCasitaId(e.target.value)}
              className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
            >
              {casitas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.capacity}) — Desde S/ {c.prices.weekday}/noche
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
                Nombre del Huésped
              </label>
              <input
                type="text"
                required
                placeholder="Nombre y Apellido"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
                Teléfono / WhatsApp
              </label>
              <input
                type="tel"
                required
                placeholder="+51 900 000 000"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
                Check-in
              </label>
              <input
                type="date"
                required
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
                Check-out
              </label>
              <input
                type="date"
                required
                min={checkIn}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
                Huéspedes
              </label>
              <select
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
              >
                {Array.from({ length: selectedCasita.maxGuests }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} pers.
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Pricing Preview */}
          <div className="bg-[#F7F4EF] p-4 border border-[#1B1917]/10 flex justify-between items-center text-xs">
            <div>
              <span className="text-[#6B635A]">Cálculo ({quote.nights} noches)</span>
              <div className="font-serif text-xl text-[#7a5d26] font-medium mt-0.5">
                Total: S/ {quote.total}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[#6B635A]">Adelanto 50% sugerido</span>
              <div className="font-medium text-[#1B1917]">S/ {quote.suggestedDeposit}</div>
            </div>
          </div>

          {/* Deposit & Payment Details */}
          <div className="pt-2 border-t border-[#1B1917]/10 space-y-3">
            <span className="text-xs uppercase tracking-wider text-[#6b6358] font-medium block">
              Registro de Pago / Anticipo (Opcional)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#6b6358] mb-1">
                  Monto Abonado (S/)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(Number(e.target.value))}
                  className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#6b6358] mb-1">
                  Método de Pago
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                >
                  <option value="yape">Yape</option>
                  <option value="plin">Plin</option>
                  <option value="transferencia_bcp">Transf. BCP</option>
                  <option value="transferencia_bbva">Transf. BBVA</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="tarjeta">Tarjeta</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#6b6358] mb-1">
                  N° Operación / Voucher
                </label>
                <input
                  type="text"
                  placeholder="Ej. OP-198273"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1">
              Notas internas
            </label>
            <input
              type="text"
              placeholder="Ej. Llega tarde 8pm, requiere traslado..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-[#1B1917]/10">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 border border-[#1B1917]/20 text-xs uppercase tracking-wider text-[#6B635A] hover:bg-[#F7F4EF]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-[#10271C] hover:bg-[#9C7A3C] text-white text-xs uppercase tracking-wider font-medium transition-colors disabled:opacity-50"
            >
              {loading ? "Registrando..." : "Guardar Reserva"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
