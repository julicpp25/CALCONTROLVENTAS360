package com.verdulapp.data.local

import androidx.room.TypeConverter
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.verdulapp.data.local.entity.SaleItem
import com.verdulapp.data.local.entity.OrderChecklistItem
import com.verdulapp.data.local.entity.FiadoPayment

class Converters {
    private val gson = Gson()

    @TypeConverter
    fun fromSaleItemList(value: List<SaleItem>?): String {
        return gson.toJson(value ?: emptyList<SaleItem>())
    }

    @TypeConverter
    fun toSaleItemList(value: String): List<SaleItem> {
        val listType = object : TypeToken<List<SaleItem>>() {}.type
        return gson.fromJson(value, listType) ?: emptyList()
    }

    @TypeConverter
    fun fromChecklist(value: List<OrderChecklistItem>?): String {
        return gson.toJson(value ?: emptyList<OrderChecklistItem>())
    }

    @TypeConverter
    fun toChecklist(value: String): List<OrderChecklistItem> {
        val listType = object : TypeToken<List<OrderChecklistItem>>() {}.type
        return gson.fromJson(value, listType) ?: emptyList()
    }

    @TypeConverter
    fun fromPaymentList(value: List<FiadoPayment>?): String {
        return gson.toJson(value ?: emptyList<FiadoPayment>())
    }

    @TypeConverter
    fun toPaymentList(value: String): List<FiadoPayment> {
        val listType = object : TypeToken<List<FiadoPayment>>() {}.type
        return gson.fromJson(value, listType) ?: emptyList()
    }
}
