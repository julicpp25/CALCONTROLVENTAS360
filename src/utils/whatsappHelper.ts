/**
 * WhatsApp Order Parser & Formatted Message Generator for VerdulApp
 */

import { OrderEntity, OrderChecklistItem, CashClosingEntity, AppSettings, FiadoEntity } from '../db/roomDatabase';

// Catalog of common fruits, vegetables, and grocery items with approximate baseline prices
const COMMON_ITEMS_CATALOG: { name: string; aliases: string[]; defaultPrice: number; unit: string }[] = [
  { name: 'Papa blanca', aliases: ['papa', 'papas', 'patata', 'patatas'], defaultPrice: 1200, unit: 'kg' },
  { name: 'Cebolla amarilla', aliases: ['cebolla', 'cebollas'], defaultPrice: 1200, unit: 'kg' },
  { name: 'Cebolla morada', aliases: ['cebolla morada'], defaultPrice: 1500, unit: 'kg' },
  { name: 'Tomate primera', aliases: ['tomate', 'tomates', 'jitomate'], defaultPrice: 1100, unit: 'kg' },
  { name: 'Plátano verde', aliases: ['platano verde', 'platanos verdes'], defaultPrice: 250, unit: 'un' },
  { name: 'Plátano maduro', aliases: ['platano maduro', 'platanos maduros', 'maduro'], defaultPrice: 250, unit: 'un' },
  { name: 'Culantro coyote', aliases: ['culantro', 'cilantro', 'recao'], defaultPrice: 650, unit: 'rollo' },
  { name: 'Chile dulce', aliases: ['chile', 'chiles', 'pimiento', 'morron'], defaultPrice: 350, unit: 'un' },
  { name: 'Aguacate Hass', aliases: ['aguacate', 'aguacates', 'palta'], defaultPrice: 700, unit: 'un' },
  { name: 'Zanahoria', aliases: ['zanahoria', 'zanahorias'], defaultPrice: 900, unit: 'kg' },
  { name: 'Limón mandarina', aliases: ['limon', 'limones', 'limon mandarina', 'limon mesino'], defaultPrice: 800, unit: 'bolsa' },
  { name: 'Sandía entera', aliases: ['sandia', 'patilla'], defaultPrice: 3200, unit: 'un' },
  { name: 'Papaya', aliases: ['papaya', 'papayas', 'lechosa'], defaultPrice: 1200, unit: 'un' },
  { name: 'Piña madura', aliases: ['piña', 'ananá'], defaultPrice: 1200, unit: 'un' },
  { name: 'Banano', aliases: ['banano', 'bananos', 'guineo', 'cambur'], defaultPrice: 100, unit: 'un' },
  { name: 'Lechuga americana', aliases: ['lechuga', 'lechugas'], defaultPrice: 750, unit: 'un' },
  { name: 'Repollo', aliases: ['repollo', 'col'], defaultPrice: 850, unit: 'un' },
  { name: 'Huevos docena', aliases: ['huevo', 'huevos', 'docena huevos', 'blanquillos'], defaultPrice: 2100, unit: 'doc' },
  { name: 'Arroz 1kg', aliases: ['arroz', 'bolsa arroz'], defaultPrice: 1350, unit: 'bolsa' },
  { name: 'Frijoles 900g', aliases: ['frijol', 'frijoles', 'caraotas'], defaultPrice: 1400, unit: 'bolsa' },
  { name: 'Azúcar 1kg', aliases: ['azucar'], defaultPrice: 950, unit: 'bolsa' },
  { name: 'Aceite 1L', aliases: ['aceite', 'aceite cocina'], defaultPrice: 1800, unit: 'bot' },
  { name: 'Café 250g', aliases: ['cafe', 'café'], defaultPrice: 2200, unit: 'bolsa' },
  { name: 'Leche 1L', aliases: ['leche'], defaultPrice: 950, unit: 'litro' },
  { name: 'Queso tierno', aliases: ['queso', 'queso blanco'], defaultPrice: 3800, unit: 'kg' }
];

export function parseWhatsAppOrderText(rawText: string): {
  customerName: string;
  customerPhone: string;
  items: OrderChecklistItem[];
  paymentStatus: 'PAGADO' | 'FIADO_FIN_DE_SEMANA';
  deliveryNotes: string;
} {
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);

  let customerName = 'Cliente WhatsApp';
  let customerPhone = '';
  let paymentStatus: 'PAGADO' | 'FIADO_FIN_DE_SEMANA' = 'PAGADO';
  const notesArray: string[] = [];
  const parsedItems: OrderChecklistItem[] = [];

  // Check for fiado keywords
  const lowerAll = rawText.toLowerCase();
  if (lowerAll.includes('fiado') || lowerAll.includes('fíado') || lowerAll.includes('apuntar') || lowerAll.includes('apuntelo') || lowerAll.includes('sabado') || lowerAll.includes('sábado') || lowerAll.includes('fin de semana') || lowerAll.includes('quincena')) {
    paymentStatus = 'FIADO_FIN_DE_SEMANA';
  }

  // Look for phone numbers in text: e.g. 8888-8888 or +506...
  const phoneMatch = rawText.match(/(\+?\d{2,3}[\s-]?)?([6-8]\d{3}[\s-]?\d{4})/);
  if (phoneMatch) {
    customerPhone = phoneMatch[0].replace(/[^\d+]/g, '');
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cleanLine = line.replace(/^[-*•–—\d.)\s]+/, '').trim();

    // Check greeting / closing / name lines
    const lineLower = line.toLowerCase();
    if (lineLower.startsWith('soy ') || lineLower.startsWith('de parte de ') || lineLower.startsWith('att:') || lineLower.startsWith('atte:')) {
      customerName = line.replace(/^(soy\s+|de\s+parte\s+de\s+|att:\s*|atte:\s*)/i, '').trim();
      continue;
    }
    if (lineLower.startsWith('hola ') && (lineLower.includes('soy ') || lineLower.includes('le saluda '))) {
      const match = line.match(/(?:soy|saluda)\s+([a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+)/i);
      if (match && match[1]) {
        customerName = match[1].trim();
      }
      continue;
    }

    if (
      lineLower.startsWith('hola') ||
      lineLower.startsWith('buenas') ||
      lineLower.startsWith('me alista') ||
      lineLower.startsWith('para pedir') ||
      lineLower.startsWith('gracias') ||
      lineLower.startsWith('muchas gracias') ||
      lineLower.includes('Dios le bendiga')
    ) {
      if (lineLower.includes('recoger') || lineLower.includes('manda') || lineLower.includes('llevar') || lineLower.includes('casa')) {
        notesArray.push(line);
      }
      continue;
    }

    if (!cleanLine) continue;

    // Line is likely an item! Extract quantity and name
    // e.g. "2 kg de papa", "3 platanos", "1/2 kg de queso", "1 sandia grande", "papa 2 kilos"
    let quantityText = '1 unidad';
    let itemName = cleanLine;

    const qtyMatch = cleanLine.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+)\s*(kg|kilos?|g|gramos?|unidades?|unids?|un|rollos?|bolsas?|latas?|litros?|l)?\s*(?:de\s+)?(.+)/i);

    if (qtyMatch) {
      const amount = qtyMatch[1];
      const unit = qtyMatch[2] || 'un';
      quantityText = `${amount} ${unit}`;
      itemName = qtyMatch[3].trim();
    } else {
      // Look for quantity at end: "papa 2 kilos"
      const endQtyMatch = cleanLine.match(/(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|unidades?|un|rollos?|bolsas?)?$/i);
      if (endQtyMatch) {
        itemName = endQtyMatch[1].trim();
        quantityText = `${endQtyMatch[2]} ${endQtyMatch[3] || 'un'}`;
      }
    }

    // Try to find approximate catalog price
    let estimatedUnitPrice = 1000;
    const matchCatalog = COMMON_ITEMS_CATALOG.find((cat) =>
      cat.aliases.some((alias) => itemName.toLowerCase().includes(alias)) ||
      itemName.toLowerCase().includes(cat.name.toLowerCase())
    );

    if (matchCatalog) {
      estimatedUnitPrice = matchCatalog.defaultPrice;
    }

    // Parse numeric multiplier from quantity
    let multiplier = 1;
    const numPart = parseFloat(quantityText.replace(',', '.'));
    if (!isNaN(numPart) && numPart > 0) {
      multiplier = numPart;
    }

    const subtotal = Math.round(multiplier * estimatedUnitPrice);

    parsedItems.push({
      id: `item-${Date.now()}-${parsedItems.length + 1}`,
      name: itemName.charAt(0).toUpperCase() + itemName.slice(1),
      quantityText: quantityText,
      isPacked: false,
      unitPrice: estimatedUnitPrice,
      subtotal: subtotal
    });
  }

  return {
    customerName,
    customerPhone,
    items: parsedItems.length > 0 ? parsedItems : [
      { id: 'item-def-1', name: 'Papa blanca', quantityText: '2 kg', isPacked: false, unitPrice: 1200, subtotal: 2400 },
      { id: 'item-def-2', name: 'Tomates primera', quantityText: '1 kg', isPacked: false, unitPrice: 1100, subtotal: 1100 },
      { id: 'item-def-3', name: 'Cebolla', quantityText: '1 kg', isPacked: false, unitPrice: 1200, subtotal: 1200 }
    ],
    paymentStatus,
    deliveryNotes: notesArray.join('. ')
  };
}

/**
 * Generate formatted WhatsApp message for customer order packing & payment
 */
export function formatWhatsAppOrderReceipt(order: OrderEntity, settings: AppSettings): string {
  const currency = settings.currencySymbol;
  const isFiado = order.paymentStatus === 'FIADO_FIN_DE_SEMANA';

  const packedItems = order.items.filter((i) => i.isPacked);
  const pendingItems = order.items.filter((i) => !i.isPacked);

  let message = `🧺 *${settings.storeName.toUpperCase()}*\n`;
  message += `👋 Hola *${order.customerName}*, su pedido ya está listo en bolsa:\n\n`;

  message += `*DETALLE DE PRODUCTOS:*\n`;
  order.items.forEach((item) => {
    const icon = item.isPacked ? '✅' : '⏳';
    message += `${icon} ${item.name} (${item.quantityText}): ${currency}${item.subtotal.toLocaleString()}\n`;
  });

  message += `\n*TOTAL: ${currency}${order.totalAmount.toLocaleString()}*\n`;
  message += `Estado de pago: ${isFiado ? '📝 *Fiado anotado a cuenta (Fin de semana)*' : '🟢 *Pagado / Por pagar al entregar*'}\n\n`;

  if (!isFiado && settings.sinpeNumber) {
    message += `📲 *Pago por Sinpe Móvil:*\n`;
    message += `Número: *${settings.sinpeNumber}*\n`;
    if (settings.sinpeOwner) message += `A nombre de: *${settings.sinpeOwner}*\n`;
    message += `(Favor enviar comprobante por este medio)\n\n`;
  }

  if (isFiado) {
    message += `🗓️ Recuerde cancelar su cuenta el fin de semana. ¡Muchas gracias por su preferencia! 🥑🥕`;
  } else {
    message += `¡Muchas gracias por su compra! Que disfrute sus verduras frescas 🍎🥦`;
  }

  return message;
}

/**
 * Generate formatted WhatsApp message for friendly debt reminder
 */
export function formatWhatsAppFiadoReminder(fiado: FiadoEntity, settings: AppSettings): string {
  const currency = settings.currencySymbol;
  let message = `👋 Hola estimado/a *${fiado.customerName}*, le saludamos de *${settings.storeName}*.\n\n`;
  message += `Le recordamos amablemente el saldo de su cuenta:\n`;
  message += `📋 Detalle: ${fiado.notes || 'Compra de verduras y abarrotes'}\n`;
  message += `💰 *Saldo pendiente: ${currency}${fiado.remainingAmount.toLocaleString()}*\n`;
  message += `🗓️ Compromiso de pago: *${fiado.dueDate}*\n\n`;

  if (settings.sinpeNumber) {
    message += `Puede cancelar en caja o por Sinpe Móvil al: *${settings.sinpeNumber}* (${settings.sinpeOwner})\n\n`;
  }

  message += `¡Agradecemos mucho su confianza y preferencia! 🤝`;
  return message;
}

/**
 * Generate formatted WhatsApp message for Daily Cash Closing
 */
export function formatWhatsAppDailyClosing(cierre: CashClosingEntity, settings: AppSettings): string {
  const currency = settings.currencySymbol;
  const isExact = cierre.difference === 0;
  const isSurplus = cierre.difference > 0;
  const diffSign = isSurplus ? `+${currency}${cierre.difference.toLocaleString()} (Sobrante)` : isExact ? 'Exacto (₡0)' : `-${currency}${Math.abs(cierre.difference).toLocaleString()} (Faltante)`;

  let message = `📊 *CIERRE DIARIO DE CAJA*\n`;
  message += `🏬 *${settings.storeName}*\n`;
  message += `📅 Fecha: *${cierre.dateStr}*\n`;
  message += `⏰ Hora: ${new Date(cierre.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n`;
  message += `👤 Responsable: *${cierre.closedBy}*\n\n`;

  message += `*VENTAS DEL DÍA POR MEDIO:*\n`;
  message += `💵 Efectivo: ${currency}${cierre.totalCashSales.toLocaleString()}\n`;
  message += `📱 Sinpe / Transferencia: ${currency}${cierre.totalSinpeSales.toLocaleString()}\n`;
  message += `💳 Tarjetas: ${currency}${cierre.totalCardSales.toLocaleString()}\n`;
  message += `📝 Fiados anotados hoy: ${currency}${cierre.totalFiadoSales.toLocaleString()}\n`;
  if (cierre.totalFiadoCollectedCash > 0) {
    message += `📥 Cobros de fiados en efectivo: ${currency}${cierre.totalFiadoCollectedCash.toLocaleString()}\n`;
  }
  const totalSales = cierre.totalCashSales + cierre.totalSinpeSales + cierre.totalCardSales + cierre.totalFiadoSales;
  message += `👉 *VENTAS TOTALES: ${currency}${totalSales.toLocaleString()}* (${cierre.salesCount} ventas)\n\n`;

  message += `*ARQUEO DE GAVETA (EFECTIVO):*\n`;
  message += `💼 Fondo inicial de caja: ${currency}${cierre.initialCashFund.toLocaleString()}\n`;
  message += `💵 Efectivo esperado en gaveta: ${currency}${cierre.totalExpectedCash.toLocaleString()}\n`;
  message += `🧾 Recuento físico contado: ${currency}${cierre.actualCashInDrawer.toLocaleString()}\n`;
  message += `⚖️ Balance / Diferencia: *${diffSign}*\n\n`;

  if (cierre.notes) {
    message += `📝 Notas: ${cierre.notes}\n\n`;
  }

  message += `✅ *Cierre registrado en Room Database (Almacenamiento Local Offline)*`;
  return message;
}

/**
 * Open WhatsApp via wa.me link with encoded text
 */
export function openWhatsApp(phone: string, text: string) {
  const cleanPhone = phone.replace(/[^\d]/g, '');
  const encodedText = encodeURIComponent(text);
  let url = '';
  if (cleanPhone) {
    url = `https://wa.me/${cleanPhone}?text=${encodedText}`;
  } else {
    url = `https://wa.me/?text=${encodedText}`;
  }

  // Use top location or standard link click
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
