package com.verdulapp.data.local.dao

import androidx.room.*
import com.verdulapp.data.local.entity.OrderEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface OrderDao {
    @Query("SELECT * FROM orders ORDER BY createdAt DESC")
    fun getAllOrders(): Flow<List<OrderEntity>>

    @Query("SELECT * FROM orders WHERE status != 'ENTREGADO' ORDER BY createdAt DESC")
    fun getPendingOrders(): Flow<List<OrderEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrUpdateOrder(order: OrderEntity): Long

    @Delete
    suspend fun deleteOrder(order: OrderEntity)
}
