import type { IngresoUnicoRequest } from '@api/ingresos-unicos.api'
import { todayIsoDateBuenosAires } from '@utils/scheduledGeneration'

export class IngresoUnicoBuilder {
  private data: Partial<IngresoUnicoRequest> = {
    descripcion: `E2E-Ingreso-Unico-${Date.now()}`,
    monto: 500,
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

  withFuenteIngresoId(fuenteIngresoId: number) {
    this.data.fuente_ingreso_id = fuenteIngresoId
    return this
  }

  build(): IngresoUnicoRequest {
    const requiredFields: Array<keyof IngresoUnicoRequest> = [
      'descripcion',
      'monto',
      'fecha',
      'fuente_ingreso_id',
    ]

    for (const field of requiredFields) {
      if (this.data[field] === undefined || this.data[field] === null || this.data[field] === '') {
        throw new Error(`Missing required ingreso unico field: ${field}`)
      }
    }

    return { ...this.data } as IngresoUnicoRequest
  }
}
