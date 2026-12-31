/**
 * Cliente HTTP da API (api-gateway).
 *
 * - O access token fica só em memória (nunca em localStorage).
 * - O refresh token fica num cookie httpOnly que o navegador envia sozinho
 *   para /api/auth/*. O JavaScript não tem acesso a ele.
 * - Ao receber 401, tenta renovar a sessão UMA vez e repete a requisição.
 * - Só a recusa do refresh (400/401/403) encerra a sessão. Limite de
 *   requisições (429), servidor fora do ar ou falha de rede não derrubam
 *   ninguém: viram `SessionRenewUnavailableError` e dá para tentar de novo.
 * - Várias abas: só uma renova por vez e compartilha o token (ver tab-sync).
 */

import { browserTabSync } from './tab-sync'

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  /** Id da requisição (X-Request-Id): o mesmo que aparece nos logs do servidor. */
  readonly requestId: string | null

  constructor(status: number, message: string, body?: unknown, requestId: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.requestId = requestId
  }

  /** Mensagens de validação devolvidas pela API (400). */
  get messages(): string[] {
    const msg = (this.body as { message?: unknown } | undefined)?.message
    if (Array.isArray(msg)) return msg.filter((m): m is string => typeof m === 'string')
    return [this.message]
  }
}

/**
 * A sessão não pôde ser renovada AGORA (limite de requisições, servidor fora
 * do ar, sem conexão), mas o cookie de refresh continua valendo: a pessoa
 * segue logada e pode tentar de novo.
 */
export class SessionRenewUnavailableError extends ApiError {
  constructor(status: number, message: string, body?: unknown, requestId: string | null = null) {
    super(status, message, body, requestId)
    this.name = 'SessionRenewUnavailableError'
  }
}

/** Falha passageira (sem conexão, limite de requisições, servidor fora): vale tentar de novo. */
export function isTemporaryFailure(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 0 || err.status === 429 || err.status >= 500)
}

/** Respostas do refresh que encerram a sessão (cookie ausente, inválido ou revogado). */
const SESSION_ENDED = new Set([400, 401, 403])

const API_PREFIX = '/api'

let accessToken: string | null = null
let refreshInFlight: Promise<string | null> | null = null
const sessionExpiredListeners = new Set<() => void>()
const sessionRenewedListeners = new Set<() => void>()

const tabs = browserTabSync()
// Outra aba renovou: adota o token novo (só se esta aba estiver logada).
tabs.onToken((token) => {
  if (accessToken !== null) accessToken = token
})
// Outra aba saiu: esta também sai.
tabs.onLogout(() => {
  if (accessToken === null) return
  accessToken = null
  sessionExpiredListeners.forEach((listener) => listener())
})

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

/** Chamado quando a sessão expira e não pode ser renovada. */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener)
  return () => sessionExpiredListeners.delete(listener)
}

/**
 * Chamado quando uma requisição recebeu 401 e a sessão foi renovada. Ex.: o
 * papel do usuário mudou e o token antigo foi cortado: os dados dele mudaram.
 */
export function onSessionRenewed(listener: () => void): () => void {
  sessionRenewedListeners.add(listener)
  return () => sessionRenewedListeners.delete(listener)
}

/**
 * Renova o access token usando o cookie de refresh.
 *
 * Chamadas simultâneas compartilham a MESMA requisição. Isso é obrigatório:
 * o backend invalida o refresh token a cada uso, e duas renovações em
 * paralelo com o mesmo cookie seriam tratadas como roubo de sessão.
 */
export function refreshAccessToken(): Promise<string | null> {
  refreshInFlight ??= (async () => {
    try {
      // Só uma aba renova por vez; se outra acabou de renovar, usa o token dela.
      const token = await tabs.refresh(renewFromServer)
      if (token) setAccessToken(token)
      return token
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

async function renewFromServer(): Promise<string | null> {
  let res: Response
  try {
    res = await fetch(`${API_PREFIX}/auth/refresh`, {
      method: 'POST',
      credentials: 'same-origin',
    })
  } catch {
    // Falha de rede: não derruba a sessão, só não renova agora.
    throw new SessionRenewUnavailableError(0, OFFLINE_MESSAGE)
  }
  if (res.ok) {
    const data = (await res.json()) as { accessToken: string }
    return data.accessToken
  }
  if (SESSION_ENDED.has(res.status)) {
    setAccessToken(null)
    return null
  }
  // Limite de requisições ou servidor fora: a sessão continua, só não renovou agora.
  const data: unknown = await res.json().catch(() => undefined)
  const requestId = res.headers.get('x-request-id')
  throw new SessionRenewUnavailableError(
    res.status,
    errorMessage(res.status, data, requestId),
    data,
    requestId,
  )
}

/** Avisa as outras abas que a pessoa saiu (elas voltam para o login). */
export function broadcastLogout(): void {
  tabs.announceLogout()
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Envia o access token e tenta renovar a sessão em caso de 401. Padrão: true. */
  auth?: boolean
  signal?: AbortSignal
}

export async function api<T>(path: string, opts: ApiRequestOptions = {}): Promise<T> {
  const res = await authedFetch(path, opts)
  if (res.status === 204) return undefined as T

  const data: unknown = await res.json().catch(() => undefined)
  if (!res.ok) throw toApiError(res, data)
  return data as T
}

/**
 * Arquivo binário (ex.: a exportação dos dados da conta), com a mesma sessão
 * e renovação do `api`. O nome vem do Content-Disposition.
 */
export async function apiDownload(path: string): Promise<{ blob: Blob; fileName: string | null }> {
  const res = await authedFetch(path, {})
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => undefined)
    throw toApiError(res, data)
  }
  const disposition = res.headers.get('content-disposition') ?? ''
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? null
  return { blob: await res.blob(), fileName }
}

/**
 * Token que já foi renovado por causa de um TRIAL_EXPIRED: se o novo também vier
 * recusado, o teste acabou de fato e não adianta renovar de novo a cada chamada.
 */
let trialRenewedToken: string | null = null

/** 403 do gateway porque o token diz que o teste grátis acabou. */
async function isTrialExpired(res: Response): Promise<boolean> {
  if (res.status !== 403) return false
  const data: unknown = await res
    .clone()
    .json()
    .catch(() => null)
  return (data as { code?: unknown } | null)?.code === 'TRIAL_EXPIRED'
}

/**
 * Faz a chamada com o access token; no 401, renova a sessão e tenta de novo.
 * No 403 TRIAL_EXPIRED também renova uma vez: o token pode ser de antes da
 * assinatura (feita em outra aba ou outro aparelho) e ainda levar o fim do teste.
 */
async function authedFetch(path: string, opts: ApiRequestOptions): Promise<Response> {
  const { method = 'GET', body, auth = true, signal } = opts

  const send = (token: string | null) =>
    fetch(`${API_PREFIX}${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(auth && token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  try {
    const sent = accessToken
    let res = await send(sent)
    if (auth && sent && sent !== trialRenewedToken && (await isTrialExpired(res))) {
      const renewed = await refreshAccessToken()
      if (renewed) {
        trialRenewedToken = renewed
        sessionRenewedListeners.forEach((listener) => listener())
        res = await send(renewed)
      }
    }
    if (res.status === 401 && auth) {
      const renewed = await refreshAccessToken()
      if (renewed) {
        sessionRenewedListeners.forEach((listener) => listener())
        res = await send(renewed)
      } else {
        sessionExpiredListeners.forEach((listener) => listener())
      }
    }
    return res
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    if (err instanceof ApiError) throw err
    throw new ApiError(0, OFFLINE_MESSAGE)
  }
}

const OFFLINE_MESSAGE = 'Não foi possível conectar ao servidor. Verifique sua conexão.'

function toApiError(res: Response, data: unknown): ApiError {
  const requestId = res.headers.get('x-request-id')
  return new ApiError(res.status, errorMessage(res.status, data, requestId), data, requestId)
}

/** Servidor fora do ar ou sobrecarregado (proxy sem resposta, serviço interno parado). */
const UNAVAILABLE = new Set([502, 503, 504])

/**
 * Mensagem do erro para a tela. Nas falhas do servidor (5xx) vai junto o código
 * da requisição: com ele dá para achar a operação inteira nos logs.
 */
function errorMessage(status: number, data: unknown, requestId: string | null): string {
  const message = baseErrorMessage(status, data)
  return status >= 500 && requestId ? `${message} (código do erro: ${requestId})` : message
}

function baseErrorMessage(status: number, data: unknown): string {
  const msg = (data as { message?: unknown } | undefined)?.message
  if (status === 429) {
    // Com `code` é limite do próprio serviço (ex.: login da conta em espera),
    // com mensagem para a tela; sem, é o limite por IP do gateway.
    const code = (data as { code?: unknown } | undefined)?.code
    return typeof code === 'string' && typeof msg === 'string'
      ? msg
      : 'Muitas tentativas. Aguarde um minuto e tente novamente.'
  }
  if (UNAVAILABLE.has(status)) {
    // O gateway diz qual serviço caiu (ex.: "Serviço de catálogo indisponível");
    // o proxy (Vite, nginx) responde sem JSON.
    return typeof msg === 'string' && msg.trim()
      ? msg
      : 'Servidor indisponível. Tente novamente em instantes.'
  }
  if (status >= 500) return 'Erro no servidor. Tente novamente em instantes.'
  if (typeof msg === 'string') return msg
  if (Array.isArray(msg) && typeof msg[0] === 'string') return msg[0]
  return 'Não foi possível concluir a operação.'
}
