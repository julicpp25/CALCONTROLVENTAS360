package com.verdulapp.data.local.dao

import androidx.room.*
import com.verdulapp.data.local.entity.FiadoEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface FiadoDao {
    @Query("SELECT * FROM fiados ORDER BY createdAt DESC")
    fun getAllFiados(): Flow<List<FiadoEntity>>

    @Query("SELECT * FROM fiados WHERE status != 'PAGADO' ORDER BY createdAt DESC")
    fun getPendingFiados(): Flow<List<FiadoEntity>>

    @Query("SELECT SUM(remainingAmount) FROM fiados WHERE status != 'PAGADO'")
    suspend fun getTotalPendingDebt(): Double?

    @Query("SELECT * FROM fiados WHERE id = :id")
    suspend fun getFiadoById(id: String): FiadoEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrUpdateFiado(fiado: FiadoEntity): Long

    @Delete
    suspend fun deleteFiado(fiado: FiadoEntity)
}
