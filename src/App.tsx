import { useEffect, useState } from 'react'
import DisplayView from './views/DisplayView'
import HostView from './views/HostView'
import AdminView from './views/AdminView'

type Route = 'home' | 'display' | 'host' | 'admin'

function routeFromHash(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash === 'display') return 'display'
  if (hash === 'host') return 'host'
  if (hash === 'admin') return 'admin'
  return 'home'
}

function NavCard({
  href,
  emoji,
  title,
  description,
}: {
  href: string
  emoji: string
  title: string
  description: string
}) {
  return (
    <a
      href={href}
      className="block rounded-3xl bg-zinc-900 p-6 ring-1 ring-zinc-800 transition hover:bg-zinc-800 hover:ring-amber-400"
    >
      <div className="text-4xl">{emoji}</div>
      <div className="mt-3 text-xl font-extrabold text-white">{title}</div>
      <p className="mt-1 text-sm text-zinc-400">{description}</p>
    </a>
  )
}

function HomeView() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-4 py-8">
      <h1 className="text-center text-4xl font-extrabold tracking-tight text-amber-300 sm:text-5xl">
        Passaparola
      </h1>
      <p className="mt-2 text-center text-lg text-zinc-300">La ruota finale</p>
      <p className="mt-1 max-w-xl text-center text-sm text-zinc-400">
        21 lettere, un concorrente al centro della ruota, un conduttore con le
        domande in mano. Scegli la vista da aprire su questo dispositivo.
      </p>
      <div className="mt-8 grid w-full gap-4 sm:grid-cols-3">
        <NavCard
          href="#/display"
          emoji="📺"
          title="Display"
          description="Ruota e webcam del concorrente, da mostrare su schermo o TV."
        />
        <NavCard
          href="#/host"
          emoji="🎙️"
          title="Conduttore"
          description="Le domande e i pulsanti verde, rosso e giallo, sul telefono."
        />
        <NavCard
          href="#/admin"
          emoji="🛠️"
          title="Admin"
          description="Crea e modifica i set di domande prima del gioco."
        />
      </div>
    </div>
  )
}

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromHash)

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  if (route === 'display') return <DisplayView />
  if (route === 'host') return <HostView />
  if (route === 'admin') return <AdminView />
  return <HomeView />
}
