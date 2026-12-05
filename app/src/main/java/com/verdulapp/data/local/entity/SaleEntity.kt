package com.verdulapp.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "sales")
data class SaleEntity(
    @PrimaryKey
    val id: String,
    val createdAt: Long = System.currentTimeMillis(),
    val dateStr: String, // YYYY-MM-DD
    val total: Double,
    val paymentMethod: String, // EFECTIVO, SINPE, TARJETA, FIADO
    val cashierRole: String,   // ADMIN, VENDEDOR
    val cashierName: String,
    val customerName: String? = null,
    val customerPhone: String? = null,
    val source: String,        // VOZ, PEDIDO_WHATSAPP, MANUAL
    val itemsJson: String,     // Lista JSON de productos
    val notes: String? = null
)

data class SaleItem(
    val id: String,
    val description: String,
    val quantity: Double,
    val unitPrice: Double,
    val subtotal: Double,
    val unit: String? = "un"
)
