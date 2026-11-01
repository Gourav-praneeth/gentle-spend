import { Check, Download, Plus, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getInstallState, requestInstall, subscribeToInstallState, type InstallState } from '../lib/install'

export function InstallSettings() {
  const [state, setState] = useState<InstallState>(() => getInstallState())
  const [installing, setInstalling] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => subscribeToInstallState(() => setState(getInstallState())), [])

  async function install() {
    setInstalling(true); setMessage('')
    const outcome = await requestInstall()
    setInstalling(false); setState(getInstallState())
    if (outcome === 'dismissed') setMessage('Install canceled. You can try again whenever you’re ready.')
    if (outcome === 'unavailable') setMessage('Use your browser menu to install GentleSpend.')
  }

  return <article className="settings-card full install-settings">
    <div className="settings-heading"><span className="mini-icon"><Download aria-hidden="true" /></span><div><h2>Install & quick add</h2><p>Open GentleSpend like an app and reach entry faster.</p></div></div>
    <div className="install-layout">
      <section aria-labelledby="install-title" className="install-guidance">
        <div><h3 id="install-title">{state.installed ? 'Installed on this device' : 'Keep GentleSpend close'}</h3><p>{state.installed ? 'GentleSpend opens in its own app window from your home screen.' : 'Installing adds a home-screen icon without using an app store.'}</p></div>
        {state.installed ? <p className="install-status"><Check aria-hidden="true" size={17} /> Ready to use</p>
          : state.promptAvailable ? <button className="button install-button" disabled={installing} onClick={() => void install()} type="button"><Download aria-hidden="true" size={17} /> {installing ? 'Opening install…' : 'Install GentleSpend'}</button>
            : state.ios ? <ol className="install-steps"><li><Share2 aria-hidden="true" size={17} /><span>Open the Share menu in your browser.</span></li><li><Plus aria-hidden="true" size={17} /><span>Choose <strong>Add to Home Screen</strong>, then confirm.</span></li></ol>
              : <p className="install-note">Open your browser menu and choose <strong>Install app</strong> or <strong>Add to home screen</strong>.</p>}
        {message && <p aria-live="polite" className="install-message" role="status">{message}</p>}
      </section>
      <section aria-labelledby="shortcut-title" className="shortcut-guide">
        <div><h3 id="shortcut-title">Quick entry from the icon</h3><p>On supported devices, long-press the installed GentleSpend icon to jump straight into a new entry.</p></div>
        <ul aria-label="Available app shortcuts" className="shortcut-list"><li><a href="?action=add-expense"><Plus aria-hidden="true" size={16} /> Add expense</a></li><li><a href="?action=add-income"><Plus aria-hidden="true" size={16} /> Add income</a></li></ul>
        <p className="shortcut-note">These direct links can also be opened now, bookmarked, or added to a phone home screen.</p>
      </section>
    </div>
  </article>
}
