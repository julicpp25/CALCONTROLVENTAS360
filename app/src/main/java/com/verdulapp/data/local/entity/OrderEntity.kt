package com.verdulapp.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "orders")
data class OrderEntity(
    @PrimaryKey
    val id: String,
    val createdAt: Long = System.currentTimeMillis(),
    val customerName: String,
    val customerPhone: String,
    val rawWhatsAppText: String,
    val itemsJson: String,
    val status: String,        // RECIBIDO, EN_ALISTADO, LISTO, ENTREGADO
    val paymentStatus: String, // PAGADO, FIADO_FIN_DE_SEMANA
    val paymentMethod: String? = "EFECTIVO",
    val totalAmount: Double,
    val deliveryNotes: String? = null,
    val dueDateLabel: String? = "Fin de semana"
)

data class OrderChecklistItem(
    val id: String,
    val name: String,
    val quantityText: String,
    val isPacked: Boolean,
    val unitPrice: Double,
    val subtotal: Double
)
