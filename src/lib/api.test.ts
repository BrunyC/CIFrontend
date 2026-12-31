import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  api,
  ApiError,
  getAccessToken,
  isTemporaryFailure,
  onSessionExpired,
  onSessionRenewed,
  refreshAccessToken,
  SessionRenewUnavailableError,
  setAccessToken,
} from './api'

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken(null)
})

afterEach(() => vi.unstubAllGlobals())

describe('refreshAccessToken', () => {
  it('chamadas simultâneas fazem UMA única requisição de refresh', async () => {
    let resolve!: (r: Response) => void
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)))

    const calls = [refreshAccessToken(), refreshAccessToken(), refreshAccessToken()]
    resolve(json(200, { accessToken: 'novo' }))

    expect(await Promise.all(calls)).toEqual(['novo', 'novo', 'novo'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(getAccessToken()).toBe('novo')
  })

  it('libera um novo refresh depois que o anterior termina', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'a' }))
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'b' }))

    expect(await refreshAccessToken()).toBe('a')
    expect(await refreshAccessToken()).toBe('b')
  })

  it('sessão inválida limpa o token', async () => {
    setAccessToken('antigo')
    fetchMock.mockResolvedValueOnce(json(401, { message: 'Sessão inválida' }))

    expect(await refreshAccessToken()).toBeNull()
    expect(getAccessToken()).toBeNull()
  })

  it('limite de requisições, servidor fora ou sem rede não encerram a sessão', async () => {
    setAccessToken('atual')
    fetchMock
      .mockResolvedValueOnce(json(429, { message: 'ThrottlerException: Too Many Requests' }))
      .mockResolvedValueOnce(json(503))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))

    for (const status of [429, 503, 0]) {
      const err: unknown = await refreshAccessToken().catch((e: unknown) => e)
      expect(err).toBeInstanceOf(SessionRenewUnavailableError)
      expect((err as ApiError).status).toBe(status)
      expect(isTemporaryFailure(err)).toBe(true)
    }
    expect(getAccessToken()).toBe('atual')
  })
})

describe('api', () => {
  it('envia o access token no header Authorization', async () => {
    setAccessToken('tok')
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }))

    await api('/auth/me')

    const init = fetchMock.mock.calls[0][1]
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })

  it('em 401 renova a sessão e repete a requisição com o novo token', async () => {
    setAccessToken('expirado')
    fetchMock
      .mockResolvedValueOnce(json(401))
      .mockResolvedValueOnce(json(200, { accessToken: 'renovado' }))
      .mockResolvedValueOnce(json(200, { id: 1 }))

    await expect(api('/auth/me')).resolves.toEqual({ id: 1 })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/refresh')
    const retry = fetchMock.mock.calls[2][1]
    expect((retry?.headers as Record<string, string>).Authorization).toBe('Bearer renovado')
  })

  it('403 TRIAL_EXPIRED com token antigo: renova uma vez e repete (assinou em outra aba)', async () => {
    const renewedListener = vi.fn()
    const unsubscribe = onSessionRenewed(renewedListener)
    setAccessToken('antes-de-assinar')
    fetchMock
      .mockResolvedValueOnce(json(403, { code: 'TRIAL_EXPIRED' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'assinado' }))
      .mockResolvedValueOnce(json(200, { id: 1 }))

    await expect(api('/orders')).resolves.toEqual({ id: 1 })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/refresh')
    const retry = fetchMock.mock.calls[2][1]
    expect((retry?.headers as Record<string, string>).Authorization).toBe('Bearer assinado')
    expect(renewedListener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('teste acabado de fato: o token renovado não é renovado de novo a cada chamada', async () => {
    setAccessToken('sem-assinatura')
    fetchMock
      .mockResolvedValueOnce(json(403, { code: 'TRIAL_EXPIRED' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'ainda-sem-assinatura' }))
      .mockResolvedValueOnce(json(403, { code: 'TRIAL_EXPIRED' }))
      .mockResolvedValueOnce(json(403, { code: 'TRIAL_EXPIRED' }))

    await expect(api('/orders')).rejects.toBeInstanceOf(ApiError)
    await expect(api('/products')).rejects.toBeInstanceOf(ApiError)
    const refreshes = fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')
    expect(refreshes).toHaveLength(1)
  })

  it('outro 403 (sem permissão) não renova a sessão', async () => {
    setAccessToken('operador')
    fetchMock.mockResolvedValueOnce(json(403, { message: 'Sem permissão' }))

    await expect(api('/finance')).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('várias requisições com 401 ao mesmo tempo compartilham um único refresh', async () => {
    setAccessToken('expirado')
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input)
      if (url === '/api/auth/refresh') return json(200, { accessToken: 'renovado' })
      const auth = (init?.headers as Record<string, string>).Authorization
      return auth === 'Bearer renovado' ? json(200, { url }) : json(401)
    })

    await Promise.all([api('/a'), api('/b'), api('/c')])

    const refreshes = fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')
    expect(refreshes).toHaveLength(1)
  })

  it('sem conseguir renovar, avisa que a sessão expirou', async () => {
    const listener = vi.fn()
    const unsubscribe = onSessionExpired(listener)
    fetchMock.mockResolvedValueOnce(json(401)).mockResolvedValueOnce(json(401))

    await expect(api('/auth/me')).rejects.toBeInstanceOf(ApiError)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('renovação barrada pelo limite: mostra o erro sem derrubar a sessão', async () => {
    const listener = vi.fn()
    const unsubscribe = onSessionExpired(listener)
    setAccessToken('vencido')
    fetchMock.mockResolvedValueOnce(json(401)).mockResolvedValueOnce(json(429))

    const err: unknown = await api('/auth/me').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(429)
    expect((err as ApiError).message).toBe(
      'Muitas tentativas. Aguarde um minuto e tente novamente.',
    )
    expect(listener).not.toHaveBeenCalled()
    expect(getAccessToken()).toBe('vencido')
    unsubscribe()
  })

  it('rotas públicas (auth: false) não tentam refresh', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { message: 'E-mail ou senha inválidos' }))

    await expect(api('/auth/login', { method: 'POST', body: {}, auth: false })).rejects.toThrow(
      'E-mail ou senha inválidos',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('traduz 429 e erros de rede para mensagens amigáveis', async () => {
    fetchMock.mockResolvedValueOnce(json(429))
    await expect(api('/x', { auth: false })).rejects.toThrow('Muitas tentativas')

    // Limite do gateway (sem code): texto genérico, não o inglês do throttler.
    fetchMock.mockResolvedValueOnce(
      json(429, { message: 'ThrottlerException: Too Many Requests', statusCode: 429 }),
    )
    await expect(api('/x', { auth: false })).rejects.toThrow('Aguarde um minuto')

    // Limite do serviço (com code): a mensagem dele.
    fetchMock.mockResolvedValueOnce(
      json(429, { message: 'Aguarde 15 minutos ou redefina a senha.', code: 'login_locked' }),
    )
    await expect(api('/x', { auth: false })).rejects.toThrow('Aguarde 15 minutos')

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(api('/x', { auth: false })).rejects.toThrow('Não foi possível conectar')
  })

  it('502/503/504 sem mensagem: "Servidor indisponível"', async () => {
    // Proxy (Vite, nginx) sem o gateway: responde texto, não JSON.
    fetchMock.mockResolvedValueOnce(new Response('', { status: 502 }))
    await expect(api('/x', { auth: false })).rejects.toThrow('Servidor indisponível')

    fetchMock.mockResolvedValueOnce(new Response('<html>Gateway Timeout</html>', { status: 504 }))
    await expect(api('/x', { auth: false })).rejects.toThrow('Servidor indisponível')
  })

  it('503 do gateway mostra qual serviço está indisponível', async () => {
    fetchMock.mockResolvedValueOnce(json(503, { message: 'Serviço de catálogo indisponível' }))
    const err = await api('/x', { auth: false }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).message).toBe('Serviço de catálogo indisponível')
    expect((err as ApiError).status).toBe(503)
  })

  it('500 continua "Erro no servidor" (não expõe detalhes internos)', async () => {
    fetchMock.mockResolvedValueOnce(json(500, { message: 'TypeError: x is undefined' }))
    await expect(api('/x', { auth: false })).rejects.toThrow('Erro no servidor')
  })

  it('expõe a lista de mensagens de validação (400)', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { message: ['Campo A inválido', 'Campo B inválido'] }),
    )

    const err = await api('/x', { auth: false }).catch((e: unknown) => e)
    expect((err as ApiError).messages).toEqual(['Campo A inválido', 'Campo B inválido'])
  })

  it('falha do servidor traz o código da requisição; erro de validação não', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Internal server error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'a1b2c3d4e5f6' },
      }),
    )
    const err = (await api('/x', { auth: false }).catch((e: unknown) => e)) as ApiError
    expect(err.requestId).toBe('a1b2c3d4e5f6')
    expect(err.message).toBe(
      'Erro no servidor. Tente novamente em instantes. (código do erro: a1b2c3d4e5f6)',
    )

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'SKU já existe' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'b2c3d4e5f6a1' },
      }),
    )
    const conflict = (await api('/x', { auth: false }).catch((e: unknown) => e)) as ApiError
    expect(conflict.requestId).toBe('b2c3d4e5f6a1')
    expect(conflict.message).toBe('SKU já existe')
  })
})
