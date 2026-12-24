import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConnectionStatus, useRealtimeSocket } from '../src/index.js'

function fakeClient() {
  const sockets = []
  const io = vi.fn((url, options) => {
    const listeners = new Map()
    let anyListener
    const socket = {
      url,
      options,
      connected: false,
      active: true,
      on: (event, handler) => listeners.set(event, handler),
      onAny: (handler) => {
        anyListener = handler
      },
      connect: vi.fn(() => {
        socket.active = true
      }),
      disconnect: vi.fn(() => {
        socket.connected = false
      }),
      fire(event, ...args) {
        if (event === 'connect') socket.connected = true
        if (event === 'disconnect') socket.connected = false
        listeners.get(event)?.(...args)
      },
      receive(event, payload) {
        anyListener?.(event, payload)
      },
    }
    sockets.push(socket)
    return socket
  })
  return { io, sockets, load: () => Promise.resolve({ io }) }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('useRealtimeSocket', () => {
  it('stays idle without a URL or when signed out', () => {
    const client = fakeClient()
    const { result } = renderHook(() =>
      useRealtimeSocket({ url: '', enabled: true, loadClient: client.load }),
    )
    expect(result.current.status).toBe('idle')
    expect(client.io).not.toHaveBeenCalled()
  })

  it('connects with the current token and passes on only known events', async () => {
    const client = fakeClient()
    const onEvent = vi.fn()
    let token = 'first'
    const { result } = renderHook(() =>
      useRealtimeSocket({
        url: 'http://api.test',
        getToken: () => token,
        onEvent,
        loadClient: client.load,
      }),
    )
    expect(result.current.status).toBe('connecting')
    await act(async () => {})
    const socket = client.sockets[0]
    token = 'refreshed'
    const auth = vi.fn()
    socket.options.auth(auth)
    expect(auth).toHaveBeenCalledWith({ token: 'refreshed' })

    act(() => socket.fire('connect'))
    expect(result.current.status).toBe('connected')

    act(() => {
      socket.receive('application.status_changed', { applicationId: 'a1', status: 'itda_verified' })
      socket.receive('notification:new', { id: 'legacy' })
    })
    expect(onEvent).toHaveBeenCalledTimes(1)
    expect(onEvent).toHaveBeenCalledWith('application.status_changed', {
      applicationId: 'a1',
      status: 'itda_verified',
    })
  })

  it('refetches after a reconnect and retries itself when the server ends the session', async () => {
    vi.useFakeTimers()
    const client = fakeClient()
    const onReconnect = vi.fn()
    const onAuthError = vi.fn()
    const { result } = renderHook(() =>
      useRealtimeSocket({
        url: 'http://api.test',
        getToken: () => 'token',
        onReconnect,
        onAuthError,
        loadClient: client.load,
      }),
    )
    await act(async () => {})
    const socket = client.sockets[0]
    act(() => socket.fire('connect'))
    expect(onReconnect).not.toHaveBeenCalled()

    act(() => socket.fire('disconnect', 'transport close'))
    expect(result.current.status).toBe('reconnecting')
    act(() => socket.fire('connect'))
    expect(onReconnect).toHaveBeenCalledTimes(1)

    act(() => socket.fire('disconnect', 'io server disconnect'))
    expect(result.current.status).toBe('reconnecting')
    expect(socket.connect).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(onAuthError).toHaveBeenCalledTimes(1)
    expect(socket.connect).toHaveBeenCalledTimes(1)
  })

  it('disconnects when the user signs out', async () => {
    const client = fakeClient()
    const { result, rerender } = renderHook(
      ({ enabled }) =>
        useRealtimeSocket({ url: 'http://api.test', enabled, loadClient: client.load }),
      { initialProps: { enabled: true } },
    )
    await act(async () => {})
    rerender({ enabled: false })
    expect(client.sockets[0].disconnect).toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
  })
})

describe('ConnectionStatus', () => {
  it('always shows a text label, not only a colour', () => {
    render(<ConnectionStatus status="reconnecting" labels={{ reconnecting: 'Reconnecting…' }} />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Reconnecting…')
    expect(status).toHaveAttribute('data-status', 'reconnecting')
  })
})
