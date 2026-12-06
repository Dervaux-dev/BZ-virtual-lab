import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../store/session'
import { api, ApiError, type PaymentSummary } from '../../lib/api'

export function BillingPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const continueGuest = useSession((state) => state.continueGuest)
  const [phone, setPhone] = useState('')
  const [schoolCode, setSchoolCode] = useState('')
  const [provider, setProvider] = useState<'mtn' | 'airtel'>('mtn')
  const [payment, setPayment] = useState<PaymentSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    void api
      .getBillingStatus()
      .then((status) => {
        if (!active) return
        if (status.hasAccess) {
          navigate('/subjects', { replace: true })
          return
        }
        setPayment(status.pendingPayment)
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(error instanceof ApiError ? error.message : t('billing.statusUnavailable'))
        }
      })
    return () => {
      active = false
    }
  }, [navigate, t])

  const checkPayment = useCallback(async (id: string): Promise<void> => {
    try {
      const result = await api.checkPayment(id)
      setPayment(result.payment)
      if (result.payment.status === 'successful') {
        const status = await api.getBillingStatus()
        if (status.hasAccess) navigate('/subjects', { replace: true })
      } else if (result.payment.status === 'failed') {
        setMessage(t('billing.paymentFailed'))
      }
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : t('billing.statusUnavailable'))
    }
  }, [navigate, t])

  const paymentId = payment?.id
  const paymentStatus = payment?.status

  useEffect(() => {
    if (!paymentId || paymentStatus !== 'pending') return
    const timer = window.setInterval(() => {
      void checkPayment(paymentId)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [paymentId, paymentStatus, checkPayment])

  const handleApplyCode = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const status = await api.applySchoolCode(schoolCode.trim())
      if (status.hasAccess) {
        navigate('/subjects', { replace: true })
      }
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : t('billing.statusUnavailable'))
    } finally {
      setLoading(false)
    }
  }

  const handleStartPayment = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const result = await api.createMonthlyPayment({ provider, phone: phone.trim() })
      setPayment(result.payment)
      setMessage(result.message)
      if (result.payment.status === 'successful') {
        const status = await api.getBillingStatus()
        if (status.hasAccess) navigate('/subjects', { replace: true })
      }
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : t('billing.statusUnavailable'))
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = (): void => {
    continueGuest()
    navigate('/subjects', { replace: true })
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f5ff] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-[#e0e3fb] bg-white p-7 shadow-[0_18px_50px_rgba(39,49,119,0.10)]">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#6268d9]">
          {t('app.name')}
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[#172554]">{t('billing.title')}</h1>
        <p className="mt-2 text-sm leading-6 text-[#6470a3]">{t('billing.description')}</p>

        <form className="mt-6 space-y-3" onSubmit={handleApplyCode}>
          <label className="block text-sm font-medium text-[#234535]">
            <span className="mb-1 block">{t('auth.schoolCode')}</span>
            <input
              value={schoolCode}
              onChange={(event) => setSchoolCode(event.target.value.toUpperCase())}
              autoComplete="off"
              disabled={loading}
              className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
            />
          </label>
          <button
            type="submit"
            disabled={loading || !schoolCode.trim()}
            className="w-full rounded-lg border border-[#6268d9] px-4 py-2.5 text-sm font-semibold text-[#6268d9] hover:bg-[#f4f5ff] disabled:opacity-50"
          >
            {t('billing.applySchoolCode')}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-[#7b8d80]">
          <span className="h-px flex-1 bg-[#d6e2da]" />
          {t('billing.orPay')}
          <span className="h-px flex-1 bg-[#d6e2da]" />
        </div>

        <form className="space-y-4" onSubmit={handleStartPayment}>
          <div className="rounded-lg bg-[#f4f5ff] p-4">
            <p className="font-semibold text-[#172554]">{t('billing.price')}</p>
            <p className="mt-1 text-xs leading-5 text-[#6470a3]">{t('billing.renewalNote')}</p>
          </div>

          <label className="block text-sm font-medium text-[#234535]">
            <span className="mb-1 block">{t('billing.paymentProvider')}</span>
            <select
              value={provider}
              onChange={(event) => {
                if (event.target.value === 'mtn' || event.target.value === 'airtel') {
                  setProvider(event.target.value)
                }
              }}
              disabled={loading}
              className="w-full rounded-lg border border-[#cbd2f7] bg-white px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
            >
              <option value="mtn">{t('billing.mtn')}</option>
              <option value="airtel">{t('billing.airtel')}</option>
            </select>
          </label>

          <label className="block text-sm font-medium text-[#234535]">
            <span className="mb-1 block">{t('billing.phone')}</span>
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="078 000 0000"
              autoComplete="tel"
              disabled={loading}
              required
              className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
            />
          </label>

          <button
            type="submit"
            disabled={loading || (payment?.status === 'pending')}
            className="w-full rounded-lg bg-[#6268d9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50"
          >
            {loading ? t('common.loading') : t('billing.pay')}
          </button>
        </form>

        {payment?.status === 'pending' && (
          <button
            type="button"
            onClick={() => void checkPayment(payment.id)}
            className="mt-3 w-full rounded-lg px-4 py-2 text-sm font-semibold text-[#6268d9] hover:bg-[#f4f5ff]"
          >
            {t('billing.checkStatus')}
          </button>
        )}

        {payment?.status === 'pending' && (
          <p className="mt-2 text-center text-xs text-[#4b6b5a]">{t('billing.pending')}</p>
        )}
        {message && (
          <p role="status" className="mt-4 rounded-lg border border-[#d6e2da] bg-[#f8faf8] px-3 py-2 text-sm text-[#4b6b5a]">
            {message}
          </p>
        )}

        <div className="mt-6 border-t border-[#e1e9e3] pt-5 text-center">
          <p className="mb-3 text-xs text-[#64796b]">{t('billing.guestNote')}</p>
          <button
            type="button"
            onClick={handleGuest}
            className="text-sm font-semibold text-[#6268d9] underline-offset-2 hover:underline"
          >
            {t('auth.continueGuest')}
          </button>
        </div>
      </div>
    </main>
  )
}
