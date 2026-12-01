import type { GastoUnicoRequest } from '@api/gastos-unicos.api'
import { todayIsoDateBuenosAires } from '@utils/scheduledGeneration'

type CatalogoIds = Pick<
  GastoUnicoRequest,
  'categoria_gasto_id' | 'importancia_gasto_id' | 'tipo_pago_id'
>

export class GastoUnicoBuilder {
  private data: Partial<GastoUnicoRequest> = {
    descripcion: `E2E-Gasto-Unico-${Date.now()}`,
    monto: 150,
    // Today (Buenos Aires): UI lists and the dashboard default to the current month,
    // so "yesterday" can land in the previous month (e.g. on the 1st).
    fecha: todayIsoDateBuenosAires(),
    moneda_origen: 'ARS',
  }

  withDescripcion(descripcion: string) {
    this.data.descripcion = descripcion
    return this
  }

  withMonto(monto: number) {
    this.data.monto = monto
    return this
  }

  withFecha(fecha: string) {
    this.data.fecha = fecha
    return this
  }

  withCatalogos(ids: CatalogoIds) {
    this.data = {
      ...this.data,
      ...ids,
    }

    return this
  }

  build(): GastoUnicoRequest {
    const requiredFields: Array<keyof GastoUnicoRequest> = [
      'descripcion',
      'monto',
      'fecha',
      'categoria_gasto_id',
      'importancia_gasto_id',
      'tipo_pago_id',
    ]

    for (const field of requiredFields) {
      if (this.data[field] === undefined || this.data[field] === null || this.data[field] === '') {
        throw new Error(`Missing required gasto unico field: ${field}`)
      }
    }

    return { ...this.data } as GastoUnicoRequest
  }
}
