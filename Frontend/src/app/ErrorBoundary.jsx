import { Component } from 'react'
import i18n from '../i18n'
import { Button } from '../components/ui'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidUpdate(previousProps) {
    // Clear the error screen when the user navigates to another page.
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      const t = i18n.t.bind(i18n)
      return (
        <main className="container-page flex min-h-[65vh] flex-col items-center justify-center text-center">
          <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-saffron-100 text-2xl text-saffron-700" aria-hidden="true">!</div>
          <h1 className="text-2xl font-bold text-ink">{t('errors.genericTitle')}</h1>
          <p className="mt-2 max-w-md text-muted">{t('errors.genericBody')}</p>
          <Button className="mt-6" onClick={() => window.location.reload()}>{t('styleguide.retry')}</Button>
        </main>
      )
    }

    return this.props.children
  }
}
