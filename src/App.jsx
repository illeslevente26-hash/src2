import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown, ArrowDownUp, ArrowLeft, ArrowRight, ArrowUp, Bell, CalendarDays, Check, CheckCheck,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Heart, House,
  ListTodo, LogOut, Menu, Moon, MoreHorizontal, Plus, Settings2,
  ShoppingBasket, Sparkles, Sun, Users, X,
} from 'lucide-react'
import './App.css'
import { supabase } from './lib/supabase'
import { getMyCouple, createCouple, joinCouple } from './lib/couples'
import {
  loadCoupleData,
  saveRecord,
  deleteRecord as deleteRemoteRecord,
  subscribeToCouple,
} from './lib/sync'
const today = new Date()
const localDate = (date) => {
  const y = date.getFullYear()
  const m = `${date.getMonth() + 1}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}
const offsetDate = (days) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return localDate(date)
}
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const getProfileId = (profile) => profile?.id || (profile?.email ? `profile:${profile.email.trim().toLowerCase()}` : 'profile:guest')
const createPurchaseRecord = (item, purchaseDate, user) => {
  const now = new Date()
  const date = purchaseDate
    ? (() => {
      const [year, month, day] = purchaseDate.split('-').map(Number)
      return new Date(year, month - 1, day, now.getHours(), now.getMinutes(), now.getSeconds())
    })()
    : now
  return {
    id: makeId(),
    itemId: item.id,
    name: item.name,
    category: item.category,
    purchasedAt: date.toISOString(),
    purchasedDate: localDate(date),
    purchasedBy: {
      profileId: getProfileId(user),
      name: user?.name || 'A te fiókod',
      color: user?.color || '#86a9d2',
    },
  }
}
const readStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key)
    return saved ? JSON.parse(saved) : fallback
  } catch {
    return fallback
  }
}
const saveStorage = (key, value) => localStorage.setItem(key, JSON.stringify(value))
const readCollection = (key, fallback, sampleTranslations) => {
  const saved = readStorage(key, null)
  if (!saved) return fallback
  return saved.map((entry) => {
    const translations = sampleTranslations[entry.id]
    if (!translations) return entry
    const migrated = { ...entry }
    Object.entries(translations).forEach(([field, [oldValue, newValue]]) => {
      if (migrated[field] === oldValue) migrated[field] = newValue
    })
    return migrated
  })
}

const initialEvents = [
  { id: 'e1', title: 'Lassú reggeli kávézás', date: offsetDate(0), time: '09:30', category: 'date', description: 'A kedvenc asztalunknál, a Juniperben.' },
  { id: 'e2', title: 'Bevásárlás hazafelé', date: offsetDate(1), time: '17:30', category: 'home', description: 'Ugorjunk be a boltba hazafelé.' },
  { id: 'e3', title: 'Vacsora Petráékkal', date: offsetDate(3), time: '19:00', category: 'social', description: 'Asztalt foglaltak a kis olasz étteremben.' },
  { id: 'e4', title: 'Vasárnapi feltöltődés', date: offsetDate(5), time: '10:00', category: 'home', description: 'Friss ágynemű, kávé és egy kis rendrakás.' },
]
const sampleEventTranslations = {
  e1: { title: ['Coffee & slow morning', initialEvents[0].title], description: ['Our favorite corner table at Juniper.', initialEvents[0].description] },
  e2: { title: ['Pick up groceries', initialEvents[1].title], description: ['Stop by the market on the way home.', initialEvents[1].description] },
  e3: { title: ['Dinner with Maya & Tom', initialEvents[2].title], description: ['They booked the little Italian place.', initialEvents[2].description] },
  e4: { title: ['Sunday reset', initialEvents[3].title], description: ['Fresh sheets, coffee, and a tidy home.', initialEvents[3].description] },
}
const initialItems = [
  { id: 'i1', name: 'Zabtej', category: 'Dairy & eggs', done: false },
  { id: 'i2', name: 'Avokádó', category: 'Produce', done: false },
  { id: 'i3', name: 'Kovászos kenyér', category: 'Bakery', done: false },
  { id: 'i4', name: 'Koktélparadicsom', category: 'Produce', done: true },
  { id: 'i5', name: 'Étcsokoládé', category: 'Snacks', done: true },
]
const sampleItemTranslations = Object.fromEntries(initialItems.map((item, index) => [item.id, { name: [['Oat milk', 'Avocados', 'Sourdough bread', 'Cherry tomatoes', 'Dark chocolate'][index], item.name] }]))
const initialTasks = [
  { id: 't1', title: 'Locsoljátok meg a növényeket', due: offsetDate(0), assignee: 'Alex', done: false },
  { id: 't2', title: 'Foglaljátok le a hétvégi kiruccanást', due: offsetDate(1), assignee: 'You', done: false },
  { id: 't3', title: 'Fizesd be a villanyszámlát', due: offsetDate(2), assignee: 'Alex', done: false },
  { id: 't4', title: 'Húzzatok friss ágyneműt', due: offsetDate(0), assignee: 'You', done: true },
]
const sampleTaskTranslations = Object.fromEntries(initialTasks.map((task, index) => [task.id, { title: [['Water the plants', 'Book the weekend getaway', 'Pay electricity bill', 'Change the bed sheets'][index], task.title] }]))

const navItems = [
  { id: 'home', label: 'Kezdőlap', icon: House },
  { id: 'calendar', label: 'Naptár', icon: CalendarDays },
  { id: 'shopping', label: 'Bevásárlás', icon: ShoppingBasket },
  { id: 'tasks', label: 'Teendők', icon: ListTodo },
  { id: 'profile', label: 'Profil', icon: Users },
]
const eventColors = { date: 'lavender', home: 'blue', social: 'peach', work: 'mint', milestone: 'gold' }
const eventCategoryLabels = { date: 'Randi', home: 'Otthon', social: 'Barátok', work: 'Munka', milestone: 'Mérföldkő' }
const shoppingCategoryLabels = { 'Dairy & eggs': 'Tejtermékek és tojás', Produce: 'Zöldség-gyümölcs', Bakery: 'Pékáru', Snacks: 'Nassolnivaló', Pantry: 'Tartós élelmiszer', Other: 'Egyéb' }
const milestoneIdeas = ['Évforduló', 'Nyaralás', 'Költözés', 'Koncert']
const formatShoppingCategory = (category) => shoppingCategoryLabels[category] || category
const formatAssignee = (assignee) => assignee === 'You' ? 'Te' : 'Párod'
const greeting = () => {
  const hour = today.getHours()
  if (hour < 11) return 'Jó reggelt'
  if (hour < 18) return 'Szép napot'
  return 'Jó estét'
}
const homeCardIds = ['today', 'shopping', 'tasks', 'countdown']
const getHomeOrder = () => {
  const saved = readStorage('together-home-order', null)
  if (!Array.isArray(saved)) return homeCardIds
  const valid = saved.filter((id) => homeCardIds.includes(id))
  return [...new Set([...valid, ...homeCardIds])]
}
const getFirstName = (name) => {
  const words = name?.trim().split(/\s+/).filter(Boolean) || []
  return words.length > 1 ? words[1] : words[0] || 'kedvesem'
}
const dateLabel = (date, options = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('hu-HU', options)
const getPurchaseDate = (purchase) => {
  if (purchase.purchasedDate) return purchase.purchasedDate
  const date = new Date(purchase.purchasedAt)
  return Number.isNaN(date.getTime()) ? null : localDate(date)
}
const dateOrdinal = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86400000
}

function App() {
    const [authUser, setAuthUser] = useState(null)
  const [couple, setCouple] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [remoteReady, setRemoteReady] = useState(false)
  const syncedDataRef = useRef(null)
  const syncQueueRef = useRef(Promise.resolve())
  const setupUserRef = useRef(null)
  const [events, setEvents] = useState(() => readCollection('together-events', initialEvents, sampleEventTranslations))
  const [items, setItems] = useState(() => readCollection('together-shopping', initialItems, sampleItemTranslations))
  const [purchaseHistory, setPurchaseHistory] = useState(() => readStorage('together-shopping-history', []))
  const [tasks, setTasks] = useState(() => readCollection('together-tasks', initialTasks, sampleTaskTranslations))
  const [countdown, setCountdown] = useState(() => readStorage('together-countdown', null))
  const [user, setUser] = useState(null)
  const [activePage, setActivePage] = useState('home')
  const [darkMode, setDarkMode] = useState(() => readStorage('together-dark', false))
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [calendarMode, setCalendarMode] = useState('month')
  const [shoppingFilter, setShoppingFilter] = useState('All items')
  const [modal, setModal] = useState(null)
  const closeTimer = useRef(null)
  const [homeOrder, setHomeOrder] = useState(getHomeOrder)
  const [reorderingHome, setReorderingHome] = useState(false)
  const [toast, setToast] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [spaceOpen, setSpaceOpen] = useState(false)

  useEffect(() => {
  if (!authUser) saveStorage('together-events', events)
}, [events, authUser])
    useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error('Munkamenet betöltési hiba:', error)
      }

      setAuthUser(data?.session?.user || null)
      setAuthLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user || null)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authUser) {
      setCouple(null)
      setUser(null)
      setRemoteReady(false)
      setupUserRef.current = null
      return
    }

    let active = true

    const loadAccount = async () => {
      try {
        let myCouple = await getMyCouple(authUser.id)
        const metadata = authUser.user_metadata || {}

        // If email confirmation delayed signup, finish creating/joining the couple after first login.
        if (!myCouple && metadata.pending_couple_setup === true && setupUserRef.current !== authUser.id) {
          setupUserRef.current = authUser.id
          const displayName = (metadata.display_name || authUser.email || '').trim()
          const inviteCode = (metadata.pending_invite_code || '').trim()

          if (inviteCode) await joinCouple(inviteCode, displayName)
          else await createCouple(displayName)

          const { error: metadataError } = await supabase.auth.updateUser({
            data: {
              ...metadata,
              pending_couple_setup: false,
              pending_invite_code: null,
            },
          })
          if (metadataError) console.warn('A regisztrációs állapot lezárása nem sikerült:', metadataError)

          myCouple = await getMyCouple(authUser.id)
          if (!myCouple) throw new Error('A közös tér létrejött, de nem sikerült betölteni.')
          setToast('Elkészült a közös teretek! ❤️')
        }

        if (!active) return

        setCouple(myCouple)
        setUser({
          id: authUser.id,
          name: myCouple?.displayName || metadata.display_name || authUser.email || '',
          email: authUser.email || '',
          partner: myCouple?.partnerName || '',
        })

        if (!myCouple) {
          setRemoteReady(false)
          setToast('A fiókhoz még nincs közös tér. Regisztrációkor hozzatok létre egyet vagy használjatok meghívókódot.')
        }
      } catch (error) {
        console.error('Közös tér betöltési hiba:', error)
        if (active) setToast(error.message || 'Nem sikerült betölteni a közös teret.')
        setupUserRef.current = null
      }
    }

    loadAccount()

    return () => {
      active = false
    }
  }, [authUser])
  useEffect(() => {
  if (!authUser) saveStorage('together-shopping', items)
}, [items, authUser])
useEffect(() => {
  if (!authUser || !couple?.coupleId) {
    setRemoteReady(false)
    syncedDataRef.current = null
    return
  }

  let active = true
  let unsubscribe = null

  const startSync = async () => {
    try {
      setRemoteReady(false)
      const data = await loadCoupleData(couple.coupleId, authUser.id, couple.partnerId)
      if (!active) return

      const initialSnapshot = {
        events: data.events || [],
        items: data.items || [],
        purchaseHistory: data.purchaseHistory || [],
        tasks: data.tasks || [],
        countdown: data.countdown ? [data.countdown] : [],
      }
      syncedDataRef.current = initialSnapshot

      setEvents(initialSnapshot.events)
      setItems(initialSnapshot.items)
      setPurchaseHistory(initialSnapshot.purchaseHistory)
      setTasks(initialSnapshot.tasks)
      setCountdown(data.countdown || null)
      setRemoteReady(true)

      unsubscribe = subscribeToCouple(couple.coupleId, change => {
        if (!active) return
        const { collection, event, record, oldId } = change
        const isDelete = event === 'DELETE'

        if (collection === 'countdown') {
          if (syncedDataRef.current) {
            syncedDataRef.current.countdown = isDelete ? [] : record ? [record] : []
          }
          setCountdown(isDelete ? null : record || null)
          return
        }

        const setters = {
          events: setEvents,
          items: setItems,
          purchaseHistory: setPurchaseHistory,
          tasks: setTasks,
        }
        const setter = setters[collection]
        if (!setter) return

        if (syncedDataRef.current) {
          const previous = syncedDataRef.current[collection] || []
          syncedDataRef.current[collection] = isDelete
            ? previous.filter(item => String(item.id) !== String(oldId))
            : record
              ? [...previous.filter(item => String(item.id) !== String(record.id)), record]
              : previous
        }

        setter(current => {
          if (isDelete) return current.filter(item => String(item.id) !== String(oldId))
          if (!record) return current
          const exists = current.some(item => String(item.id) === String(record.id))
          return exists
            ? current.map(item => String(item.id) === String(record.id) ? record : item)
            : [...current, record]
        })
      })
    } catch (error) {
      console.error('Közös adatok betöltési hiba:', error)
      if (active) {
        setRemoteReady(false)
        setToast('Nem sikerült betölteni a közös adatokat. Ellenőrizd az internetkapcsolatot.')
      }
    }
  }

  startSync()

  return () => {
    active = false
    if (unsubscribe) unsubscribe()
  }
}, [authUser?.id, couple?.coupleId])

// Persist only the changes made after the initial remote load. Demo data is never uploaded.
useEffect(() => {
  if (!authUser || !couple?.coupleId || !remoteReady || !syncedDataRef.current) return

  const collections = [
    { key: 'events', table: 'events', records: events },
    { key: 'items', table: 'shopping_items', records: items },
    { key: 'purchaseHistory', table: 'purchase_history', records: purchaseHistory },
    { key: 'tasks', table: 'tasks', records: tasks },
    { key: 'countdown', table: 'countdowns', records: countdown ? [countdown] : [] },
  ]

  syncQueueRef.current = syncQueueRef.current.then(async () => {
    if (!syncedDataRef.current) return

    for (const collection of collections) {
      const previous = syncedDataRef.current[collection.key] || []
      const current = collection.records

      for (const record of current) {
        const oldRecord = previous.find(item => String(item.id) === String(record.id))
        if (oldRecord && JSON.stringify(oldRecord) === JSON.stringify(record)) continue

        await saveRecord(collection.table, record, couple.coupleId, authUser.id)
      }

      for (const oldRecord of previous) {
        const stillExists = current.some(item => String(item.id) === String(oldRecord.id))
        if (!stillExists) {
          await deleteRemoteRecord(collection.table, oldRecord.id, couple.coupleId)
        }
      }

      if (syncedDataRef.current) syncedDataRef.current[collection.key] = current
    }
  }).catch(error => {
    console.error('Supabase mentési hiba:', error)
    setToast('Nem sikerült menteni a közös adatokat. Ellenőrizd az internetkapcsolatot.')
  })
}, [events, items, purchaseHistory, tasks, countdown, authUser?.id, couple?.coupleId, remoteReady])
useEffect(() => {
  if (!authUser) saveStorage('together-shopping-history', purchaseHistory)
}, [purchaseHistory, authUser])

useEffect(() => {
  if (!authUser) saveStorage('together-tasks', tasks)
}, [tasks, authUser])

useEffect(() => {
  if (!authUser) saveStorage('together-countdown', countdown)
}, [countdown, authUser])
  useEffect(() => { saveStorage('together-dark', darkMode) }, [darkMode])
  useEffect(() => { saveStorage('together-home-order', homeOrder) }, [homeOrder])
  useEffect(() => () => window.clearTimeout(closeTimer.current), [])
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const completedItems = items.filter((item) => item.done).length
  const pendingTasks = tasks.filter((task) => !task.done)
  const upcomingEvents = [...events].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const displayTasks = tasks.map(task => ({
    ...task,
    assignee: task.assigneeId ? (task.assigneeId === authUser?.id ? 'You' : 'Alex') : task.assignee,
  }))
  const pageTitle = navItems.find((item) => item.id === activePage)?.label || 'Kezdőlap'
  const openModal = (type, record = null) => {
    window.clearTimeout(closeTimer.current)
    setModal({ type, record })
  }
  const openAuthModal = (mode) => {
    window.clearTimeout(closeTimer.current)
    setModal({ type: 'auth', mode })
  }
  const closeModal = () => {
    setModal((current) => current && !current.closing ? { ...current, closing: true } : current)
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setModal(null), 280)
  }
  const moveHomeCard = (cardId, direction) => {
    setHomeOrder((current) => {
      const currentIndex = current.indexOf(cardId)
      const nextIndex = currentIndex + direction
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      ;[next[currentIndex], next[nextIndex]] = [next[nextIndex], next[currentIndex]]
      return next
    })

  }
  const switchPage = (page) => {
    setActivePage(page)
    setMobileMenuOpen(false)
  }

  const saveEvent = (event) => {
    setEvents((current) => event.id ? current.map((item) => item.id === event.id ? event : item) : [...current, { ...event, id: makeId() }])
    if (event.countdownId) {
      setCountdown((current) => current?.id === event.countdownId
        ? { ...current, title: event.title, date: event.date, time: event.time }
        : current)
    }
    closeModal()
    setToast(event.id ? 'Esemény frissítve' : 'Esemény hozzáadva a naptárhoz')
  }
  const saveItem = (item) => {
    if (item.historyId) {
      setPurchaseHistory((current) => current.map((purchase) => purchase.id === item.historyId ? { ...purchase, name: item.name, category: item.category } : purchase))
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, name: item.name, category: item.category } : entry))
      closeModal()
      setToast('Vásárlási előzmény frissítve.')
      return
    }
    if (item.id) {
      setItems((current) => current.map((entry) => entry.id === item.id ? item : entry))
      if (item.done) {
        setPurchaseHistory((current) => current.map((purchase) => purchase.itemId === item.id ? { ...purchase, name: item.name, category: item.category } : purchase))
      }
    } else {
      setItems((current) => [...current, { ...item, id: makeId(), done: false }])
    }
    closeModal()
    setToast(item.id ? 'Tétel frissítve' : 'Felkerült a bevásárlólistára')
  }
  const saveTask = (task) => {
    const savedTask = {
      ...task,
      assigneeId: task.assignee === 'You' ? authUser?.id || null : couple?.partnerId || null,
    }
    setTasks((current) => task.id ? current.map((entry) => entry.id === task.id ? savedTask : entry) : [...current, { ...savedTask, id: makeId(), done: false }])
    closeModal()
    setToast(task.id ? 'Teendő frissítve' : 'Teendő hozzáadva')
  }
  const deleteRecord = (type, id) => {
    if (type === 'event') {
      setEvents((current) => current.filter((entry) => entry.id !== id))
      setCountdown((current) => current?.eventId === id ? { ...current, eventId: null } : current)
    }
    if (type === 'item') {
      setItems((current) => current.filter((entry) => entry.id !== id))
      setPurchaseHistory((current) => current.filter((purchase) => purchase.itemId !== id))
    }
    if (type === 'task') setTasks((current) => current.filter((entry) => entry.id !== id))
    closeModal()
    setToast('Eltávolítva')
  }
  const saveCountdown = (form) => {
    const countdownId = countdown?.id || makeId()
    const selectedEvent = form.eventId === 'new' ? null : events.find((event) => event.id === form.eventId)
    const previousEvent = countdown ? events.find((event) => event.id === countdown.eventId || event.countdownId === countdown.id) : null
    const eventId = selectedEvent?.id || (previousEvent?.countdownManaged ? previousEvent.id : makeId())
    const nextCountdown = {
      id: countdownId,
      eventId,
      title: form.title.trim(),
      date: form.date,
      time: form.time,
    }

    setEvents((current) => {
      const next = current.flatMap((event) => {
        const isCurrentCountdownEvent = event.countdownId === countdownId || event.id === countdown?.eventId
        if (!isCurrentCountdownEvent || event.id === eventId) return [event]
        if (event.countdownManaged) return []
        const unlinkedEvent = { ...event }
        delete unlinkedEvent.countdownId
        return [unlinkedEvent]
      })
      const eventIndex = next.findIndex((event) => event.id === eventId)
      const linkedEvent = eventIndex >= 0
        ? { ...next[eventIndex], title: nextCountdown.title, date: nextCountdown.date, time: nextCountdown.time, countdownId }
        : { id: eventId, title: nextCountdown.title, date: nextCountdown.date, time: nextCountdown.time, category: 'date', description: 'Közös mérföldkő', countdownId, countdownManaged: true }
      if (eventIndex >= 0) next[eventIndex] = linkedEvent
      else next.push(linkedEvent)
      return next
    })
    setCountdown(nextCountdown)
    closeModal()
    setToast('A mérföldkő elmentve, a naptárral szinkronizálva.')
  }
  const deleteCountdown = () => {
    if (!countdown) return
    setEvents((current) => current.flatMap((event) => {
      if (event.countdownId !== countdown.id && event.id !== countdown.eventId) return [event]
      if (event.countdownManaged) return []
      const unlinkedEvent = { ...event }
      delete unlinkedEvent.countdownId
      return [unlinkedEvent]
    }))
    setCountdown(null)
    closeModal()
    setToast('A mérföldkő-visszaszámláló törölve.')
  }
  const toggleItem = (id) => {
    const item = items.find((entry) => entry.id === id)
    if (!item) return
    if (item.done) {
      setItems((current) => current.map((entry) => entry.id === id ? { ...entry, done: false } : entry))
      setPurchaseHistory((current) => current.filter((purchase) => purchase.itemId !== id))
      return
    }
    const purchase = createPurchaseRecord(item, null, user)
    setItems((current) => current.map((entry) => entry.id === id ? { ...entry, done: true } : entry))
    setPurchaseHistory((current) => [...current.filter((entry) => entry.itemId !== id), purchase])
  }
  const addPurchasedItem = (name, category, purchaseDate) => {
    const item = { id: makeId(), name, category, done: true }
    const purchase = createPurchaseRecord(item, purchaseDate, user)
    setItems((current) => [...current, item])
    setPurchaseHistory((current) => [...current, purchase])
    setToast('A vásárlás bekerült az előzményekbe.')
  }
  const returnPurchaseToList = (purchase) => {
    setItems((current) => {
      const existing = current.some((item) => item.id === purchase.itemId)
      return existing
        ? current.map((item) => item.id === purchase.itemId ? { ...item, name: purchase.name, category: purchase.category, done: false } : item)
        : [...current, { id: purchase.itemId, name: purchase.name, category: purchase.category, done: false }]
    })
    setPurchaseHistory((current) => current.filter((entry) => entry.id !== purchase.id))
    setToast('A tétel visszakerült a bevásárlólistára.')
  }
  const deletePurchase = (purchase) => {
    setItems((current) => current.filter((item) => item.id !== purchase.itemId))
    setPurchaseHistory((current) => current.filter((entry) => entry.id !== purchase.id))
    setToast('A tétel törölve a vásárlási előzményekből.')
  }
  const toggleTask = (id) => setTasks((current) => current.map((task) => task.id === id ? { ...task, done: !task.done } : task))
 
const authenticate = async (form, mode) => {
  try {
    const email = form.email.trim().toLowerCase()

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setToast('Adj meg egy érvényes e-mail-címet.')
      return
    }

    if (mode === 'register') {
      const displayName = form.name.trim()
      if (!displayName) {
        setToast('Add meg a nevedet!')
        return
      }
      if (form.password.length < 6) {
        setToast('A jelszó legalább 6 karakterből álljon.')
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: {
          data: {
            display_name: displayName,
            pending_couple_setup: true,
            pending_invite_code: form.inviteCode?.trim().toUpperCase() || null,
          },
        },
      })
      if (error) throw error

      closeModal()
      if (!data.session) {
        setToast('Regisztráció sikeres! Erősítsd meg az e-mail-címedet, majd jelentkezz be. A közös tér beállítása utána automatikusan folytatódik.')
        return
      }

      setAuthUser(data.user)
      setToast('Fiók létrehozva. Beállítjuk a közös tereteket…')
      return
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password: form.password })
    if (error) throw error

    setAuthUser(data.user)
    closeModal()
    setToast('Sikeres bejelentkezés! Betöltjük a közös tereteket…')
  } catch (error) {
    console.error('Hitelesítési hiba:', error)
    setToast(error.message || 'Hiba történt. Kérlek, próbáld újra.')
  }
}

  const saveProfile = async (profile) => {
    if (!authUser) {
      setToast('A profil módosításához előbb jelentkezz be.')
      return false
    }

    const displayName = profile.name.trim()
    if (!displayName) {
      setToast('A neved nem lehet üres.')
      return false
    }

    try {
      const { error: nameError } = await supabase.rpc('update_my_display_name', {
        p_display_name: displayName,
      })
      if (nameError) throw nameError

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { display_name: displayName },
      })
      if (metadataError) throw metadataError

      setUser(current => ({ ...current, name: displayName }))
      setCouple(current => current ? { ...current, displayName } : current)

      if (profile.email.trim().toLowerCase() !== (authUser.email || '').toLowerCase()) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: profile.email.trim().toLowerCase(),
        })
        if (emailError) throw emailError
        setToast('A neved mentve. Az új e-mail-cím használatához erősítsd meg a Supabase által küldött levelet.')
      } else {
        setToast('A profilneved frissítve.')
      }
      return true
    } catch (error) {
      console.error('Profilmentési hiba:', error)
      setToast(error.message || 'Nem sikerült menteni a profilodat.')
      return false
    }
  }

  return (
    <div className={`app-shell${darkMode ? ' dark' : ''}`}>
      <aside className={`sidebar${mobileMenuOpen ? ' sidebar-open' : ''}`}>
        <div className="brand"><span className="brand-mark"><Heart size={17} fill="currentColor" /></span><span>together<span className="brand-period">.</span></span></div>
        <div className="space-section">
          <button type="button" className="space-card" aria-expanded={spaceOpen} aria-controls="space-members" aria-label={spaceOpen ? 'Taglista elrejtése' : 'Taglista megjelenítése'} onClick={() => setSpaceOpen((open) => !open)}>
            <div className="space-avatars"><span className="avatar avatar-sam">{getFirstName(user?.name)?.[0] || 'S'}</span><span className="avatar avatar-alex">{getFirstName(user?.partner)?.[0] || 'Á'}</span></div>
            <div className="space-copy"><strong>A mi kis világunk</strong><span>Csak ketten</span></div>
            <ChevronDown className="space-card-chevron" size={15} aria-hidden="true" />
          </button>
          <div className={`space-members${spaceOpen ? ' open' : ''}`} id="space-members" role="region" aria-label="A mi kis világunk tagjai" aria-hidden={!spaceOpen}>
            <div className="space-member">
              <span className="avatar avatar-sam">{getFirstName(user?.name)?.[0] || 'S'}</span>
              <span className="space-member-copy"><strong>{user?.name || 'A te fiókod'}</strong><small>Te</small></span>
            </div>
            <div className="space-member">
              <span className="avatar avatar-alex">{getFirstName(user?.partner)?.[0] || 'Á'}</span>
              <span className="space-member-copy"><strong>{user?.partner || 'A párod'}</strong><small>Párod</small></span>
            </div>
          </div>
        </div>
        <div className="nav-caption">KÖZÖS TERETEK</div>
        <nav className="main-nav" aria-label="Fő navigáció">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button type="button" className={`nav-link${activePage === id ? ' active' : ''}`} key={id} onClick={() => switchPage(id)}>
              <Icon size={18} strokeWidth={activePage === id ? 2.2 : 1.8} /><span>{label}</span>
              {id === 'tasks' && <span className="nav-count">{pendingTasks.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><Sparkles size={16} /><span>Apróságok, együtt.</span></div>
          <button type="button" className="profile-mini" onClick={() => switchPage('profile')}>
            <span className="avatar avatar-sam profile-avatar">{getFirstName(user?.name)?.[0] || 'S'}</span>
            <span className="profile-mini-copy"><strong>{user?.name || 'A te fiókod'}</strong><small>Saját profil</small></span>
            <MoreHorizontal size={19} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button type="button" className="mobile-menu icon-button" aria-label="Navigáció megnyitása" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><Menu size={21} /></button>
          <div className="breadcrumbs"><span>Közös teretek</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div>
          <div className="top-actions">
            <button type="button" className="icon-button" aria-label={darkMode ? 'Váltás világos témára' : 'Váltás sötét témára'} onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button type="button" className="icon-button notification-button" aria-label="Emlékeztetők megtekintése" onClick={() => switchPage('tasks')}><Bell size={18} /><i /></button>
            <button type="button" className="top-avatar avatar avatar-sam" aria-label="Profil megnyitása" onClick={() => switchPage('profile')}>{getFirstName(user?.name)?.[0] || 'S'}</button>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'home' && <HomePage user={user} syncReady={Boolean(authUser && couple?.coupleId && remoteReady)} events={upcomingEvents} items={items} tasks={displayTasks} completedItems={completedItems} countdown={countdown} onEditCountdown={() => openModal('countdown', countdown)} onNavigate={switchPage} onAddEvent={() => openModal('event')} onAddTask={() => openModal('task')} onToggleTask={toggleTask} homeOrder={homeOrder} onMoveCard={moveHomeCard} reordering={reorderingHome} onToggleReordering={() => setReorderingHome(!reorderingHome)} />}
          {activePage === 'calendar' && <CalendarPage events={events} month={month} setMonth={setMonth} mode={calendarMode} setMode={setCalendarMode} onAdd={() => openModal('event')} onEdit={(event) => openModal('event', event)} />}
          {activePage === 'shopping' && <ShoppingPage syncReady={Boolean(authUser && couple?.coupleId && remoteReady)} items={items} completedItems={completedItems} purchaseHistory={purchaseHistory} filter={shoppingFilter} setFilter={setShoppingFilter} onAdd={() => openModal('item')} onEdit={(item) => openModal('item', item)} onToggle={toggleItem} onAddPurchased={addPurchasedItem} onReturnPurchase={returnPurchaseToList} onDeletePurchase={deletePurchase} onClear={() => { setItems((current) => current.filter((item) => !item.done)); setToast('A kipipált tételek törölve; az előzmények megmaradtak.') }} />}
          {activePage === 'tasks' && <TasksPage syncReady={Boolean(authUser && couple?.coupleId && remoteReady)} tasks={displayTasks} user={user} onAdd={() => openModal('task')} onEdit={(task) => openModal('task', task)} onToggle={toggleTask} />}
          {activePage === 'profile' && <ProfilePage user={user} inviteCode={couple?.inviteCode || ''} syncReady={Boolean(authUser && couple?.coupleId && remoteReady)} darkMode={darkMode} setDarkMode={setDarkMode} onSaveProfile={saveProfile} onSignOut={async () => {
            const { error } = await supabase.auth.signOut()
            if (error) { setToast(error.message || 'Nem sikerült kijelentkezni.'); return }
            setUser(null)
            setCouple(null)
            setRemoteReady(false)
            syncedDataRef.current = null
            setEvents(initialEvents)
            setItems(initialItems)
            setPurchaseHistory([])
            setTasks(initialTasks)
            setCountdown(null)
            setActivePage('home')
            openAuthModal('login')
          }} onLogin={() => openAuthModal('login')} onRegister={async () => { if (authUser) await supabase.auth.signOut(); openAuthModal('register') }} />}
        </div>
      </main>
      <nav className="mobile-nav" aria-label="Mobilnavigáció">
        {navItems.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={`mobile-nav-link${activePage === id ? ' active' : ''}`} onClick={() => switchPage(id)}><Icon size={20} /><span>{label}</span></button>)}
      </nav>
      {mobileMenuOpen && <button className="sidebar-scrim" aria-label="Navigáció bezárása" onClick={() => setMobileMenuOpen(false)} />}
      {modal && <Modal modal={modal} events={events} onClose={closeModal} onSaveEvent={saveEvent} onSaveItem={saveItem} onSaveTask={saveTask} onSaveCountdown={saveCountdown} onDeleteCountdown={deleteCountdown} onDelete={deleteRecord} onAuthenticate={authenticate} />}
      {toast && <div className="toast" role="status"><span className="toast-check"><Check size={14} /></span>{toast}</div>}
    </div>
  )
}

function PageHeading({ eyebrow, title, description, children }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children && <div className="heading-actions">{children}</div>}</div>
}

function HomePage({ user, syncReady, events, items, tasks, completedItems, countdown, onEditCountdown, onNavigate, onAddEvent, onAddTask, onToggleTask, homeOrder, onMoveCard, reordering, onToggleReordering }) {
  const firstName = getFirstName(user?.name)
  const remaining = items.length - completedItems
  const orderControls = (id) => <CardOrderControls id={id} order={homeOrder} onMove={onMoveCard} visible={reordering} />
  const cards = {
    today: <section className="surface-card today-card">
      <div className="card-heading"><div><div className="card-kicker">MA EGYÜTT</div><h3>A mai nap röviden</h3></div><div className="home-card-actions"><button type="button" className="text-button" onClick={() => onNavigate('calendar')}>Teljes naptár <ArrowRight size={14} /></button>{orderControls('today')}</div></div>
      <div className="today-date"><span className="today-number">{today.getDate()}</span><div><strong>{today.toLocaleDateString('hu-HU', { weekday: 'long' })}</strong><span>{today.toLocaleDateString('hu-HU', { month: 'long', year: 'numeric' })}</span></div><CalendarDays size={18} /></div>
      {events.filter((event) => event.date === localDate(today)).length > 0 ? events.filter((event) => event.date === localDate(today)).map((event) => <EventRow key={event.id} event={event} />) : <div className="quiet-plan"><span className="quiet-icon"><Sparkles size={17} /></span><div><strong>Ma jut idő egy kis pihenésre</strong><span>Nincs mára program — élvezzétek a nyugalmat!</span></div></div>}
      <div className="soft-divider" />
      <div className="mini-section-head"><span>LEGKÖZELEBB</span><button type="button" className="icon-button tiny" aria-label="Esemény hozzáadása" onClick={onAddEvent}><Plus size={17} /></button></div>
      {events.filter((event) => event.date >= localDate(today)).slice(0, 2).map((event) => <EventRow key={event.id} event={event} compact />)}
    </section>,
    shopping: <section className="surface-card list-preview-card">
      <div className="card-heading"><div><div className="card-kicker">AZ APRÓSÁGOK</div><h3>Közös bevásárlólista</h3></div><div className="home-card-actions"><button type="button" className="circle-arrow" aria-label="Bevásárlólista megnyitása" onClick={() => onNavigate('shopping')}><ArrowRight size={16} /></button>{orderControls('shopping')}</div></div>
      <div className="shopping-progress"><div className="progress-ring"><span>{remaining}</span></div><div><strong>{remaining} tételt kell még beszerezni</strong><span>{completedItems} már a kosárban</span></div></div>
      <div className="preview-items">{items.filter((item) => !item.done).slice(0, 3).map((item) => <div className="preview-item" key={item.id}><span className="unchecked-dot" /><span>{item.name}</span><small>{formatShoppingCategory(item.category)}</small></div>)}</div>
      <button type="button" className="card-bottom-link" onClick={() => onNavigate('shopping')}>Bevásárlólista megnyitása <ArrowRight size={14} /></button>
    </section>,
    tasks: <section className="surface-card tasks-preview">
      <div className="card-heading"><div><div className="card-kicker">RÁTOK VÁR</div><h3>Néhány apró teendő</h3></div><div className="home-card-actions"><button type="button" className="text-button" onClick={() => onNavigate('tasks')}>Összes megtekintése <ArrowRight size={14} /></button>{orderControls('tasks')}</div></div>
      <div className="task-preview-list">{tasks.filter((task) => !task.done).slice(0, 3).map((task) => <TaskRow key={task.id} task={task} onToggle={onToggleTask} />)}</div>
      <button type="button" className="add-inline" onClick={onAddTask}><Plus size={15} /> Új apró teendő</button>
    </section>,
    countdown: <CountdownCard countdown={countdown} onEdit={onEditCountdown} orderControls={orderControls('countdown')} />,
  }
  return (
    <div className="home-page">
      <PageHeading eyebrow={dateLabel(localDate(today), { weekday: 'long', month: 'long', day: 'numeric' }).toLocaleUpperCase('hu-HU')} title={<>{greeting()}, {firstName}!<span className="heading-heart"> ✨</span></>} description="Egy kis hely a közös életetek minden apró és nagy pillanatának.">
        <button type="button" className="secondary-button layout-toggle" onClick={onToggleReordering}>{reordering ? 'Kész' : 'Kártyák átrendezése'}</button>
      </PageHeading>
      <section className="welcome-card">
        <div className="welcome-content"><span className="welcome-kicker"><Heart size={13} fill="currentColor" /> A KÖZÖS TERETEK</span><h2>Legyen helye<br />a szép dolgoknak.</h2><p>Nagy tervek, apró teendők és minden, ami a kettő között van — itt mindennek jut hely.</p><button type="button" className="welcome-button" onClick={() => onNavigate('calendar')}>Tervezzetek valami szépet <ArrowRight size={16} /></button></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-sun" /><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-heart"><Heart size={50} fill="currentColor" strokeWidth={1.2} /></div><span className="art-star star-one">✦</span><span className="art-star star-two">✧</span><span className="art-plant">〰</span></div>
        <div className="welcome-footer"><span><span className="status-dot" /> CSAK NEKTEK</span><span>{syncReady ? 'Mentve a közös térben' : 'Helyi előnézet'}</span></div>
      </section>
      <div className="overview-grid">
        {homeOrder.map((id) => <div key={id} className={`home-order-card home-order-${id}`}>{cards[id]}</div>)}
      </div>
      <div className="local-note"><CircleHelp size={14} /><span>{syncReady ? 'A közös adatok a párod eszközén is elérhetők.' : 'Jelentkezzetek be, és hozzatok létre közös teret az eszközök közötti szinkronizáláshoz.'}</span></div>
    </div>

  )
}

function CountdownCard({ countdown, onEdit, orderControls }) {
  const remainingDays = countdown ? dateOrdinal(countdown.date) - dateOrdinal(localDate(today)) : null
  const countdownMessage = remainingDays === 0
    ? 'Ma van a napja!'
    : remainingDays < 0
      ? 'Ez a mérföldkő már elmúlt'
      : ''

  return <section className="surface-card countdown-card">
    <div className="card-heading">
      <div><div className="card-kicker">KÖZÖS MÉRFÖLDKŐ</div><h3>{countdown?.title || 'Visszaszámláló'}</h3></div>
      <div className="home-card-actions">
        <button type="button" className="icon-button" aria-label={countdown ? 'Mérföldkő szerkesztése' : 'Mérföldkő beállítása'} title={countdown ? 'Mérföldkő szerkesztése' : 'Mérföldkő beállítása'} onClick={onEdit}><Settings2 size={16} /></button>
        {orderControls}
      </div>
    </div>
    {countdown ? <div className="countdown-content">
      <div className={`countdown-number${remainingDays < 0 ? ' past' : ''}`}>
        <strong>{Math.max(remainingDays, 0)}</strong><span>{remainingDays > 0 ? 'nap van hátra' : 'nap'}</span>
      </div>
      <div className="countdown-copy">
        {countdownMessage && <strong>{countdownMessage}</strong>}
        <span><CalendarDays size={14} />{formatPickerDate(countdown.date)} · {countdown.time}</span>
      </div>
    </div> : <div className="countdown-empty">
      <span className="countdown-empty-icon"><CalendarDays size={18} /></span>
      <div><strong>Vár rátok egy különleges pillanat?</strong><span>Állítsatok be egy közös mérföldkövet.</span></div>
    </div>}
  </section>
}

function CardOrderControls({ id, order, onMove, visible }) {
  if (!visible) return null
  const index = order.indexOf(id)
  return <div className="card-order-controls" aria-label="Kártya sorrendje">
    <button type="button" aria-label="Kártya feljebb mozgatása" title="Mozgatás feljebb" disabled={index === 0} onClick={() => onMove(id, -1)}><ArrowUp size={14} /></button>
    <button type="button" aria-label="Kártya lejjebb mozgatása" title="Mozgatás lejjebb" disabled={index === order.length - 1} onClick={() => onMove(id, 1)}><ArrowDown size={14} /></button>
  </div>
}

function EventRow({ event, compact = false }) {
  return <div className={`event-row${compact ? ' event-row-compact' : ''}`}><span className={`event-mark ${eventColors[event.category] || 'blue'}`} /><div className="event-time">{event.time}</div><div className="event-detail"><strong>{event.title}</strong>{!compact && <span>{event.description}</span>}</div><span className={`event-category ${eventColors[event.category] || 'blue'}`}>{eventCategoryLabels[event.category] || event.category}</span></div>
}

function TaskRow({ task, onToggle }) {
  return <div className={`task-row${task.done ? ' task-done' : ''}`}><button type="button" className={`task-check${task.done ? ' checked' : ''}`} aria-label={task.done ? 'Teendő visszaállítása' : 'Teendő kipipálása'} onClick={() => onToggle(task.id)}>{task.done && <Check size={13} />}</button><div className="task-row-copy"><strong>{task.title}</strong><span>{task.due === localDate(today) ? 'Ma' : dateLabel(task.due, { month: 'short', day: 'numeric' })}</span></div><span className={`assignee-pill ${task.assignee === 'You' ? 'assignee-you' : ''}`}>{task.assignee === 'You' ? 'S' : 'Á'}</span></div>
}

function CalendarPage({ events, month, setMonth, mode, setMode, onAdd, onEdit }) {
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]
  while (cells.length % 7) cells.push(null)
  const selectedDate = localDate(today)
  const monthEvents = events.filter((event) => {
    const date = new Date(`${event.date}T12:00:00`)
    return date.getMonth() === monthIndex && date.getFullYear() === year
  }).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const weekStart = new Date(today)
  weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart)
    date.setDate(weekStart.getDate() + index)
    return localDate(date)
  })
  const shownDates = mode === 'week' ? weekDates : cells.map((day) => day ? localDate(new Date(year, monthIndex, day)) : null)
  return (
    <div className="calendar-page">
      <PageHeading eyebrow="TERVEZZETEK KÖZÖSEN" title="A ti naptáratok" description="Minden, amit már alig vártok." ><button type="button" className="primary-button" onClick={onAdd}><Plus size={17} /> Esemény hozzáadása</button></PageHeading>
      <section className="surface-card calendar-card">
        <div className="calendar-toolbar"><div className="month-switch"><button type="button" className="icon-button" aria-label="Előző hónap" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft size={18} /></button><h2>{month.toLocaleDateString('hu-HU', { month: 'long', year: 'numeric' })}</h2><button type="button" className="icon-button" aria-label="Következő hónap" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight size={18} /></button><button type="button" className="today-button" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>Ma</button></div><div className="view-switch"><button type="button" className={mode === 'month' ? 'selected' : ''} onClick={() => setMode('month')}>Hónap</button><button type="button" className={mode === 'week' ? 'selected' : ''} onClick={() => setMode('week')}>Hét</button></div></div>
        <div className={`calendar-grid${mode === 'week' ? ' week-grid' : ''}`}><div className="weekday-row">{['HÉ', 'KE', 'SZE', 'CS', 'PÉ', 'SZO', 'V'].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-days">{shownDates.map((date, index) => {
          const dateObj = date ? new Date(`${date}T12:00:00`) : null
          const dayEvents = date ? events.filter((event) => event.date === date) : []
          const otherMonth = mode === 'month' && dateObj && dateObj.getMonth() !== monthIndex
          return <div className={`calendar-day${!date ? ' empty-day' : ''}${date === selectedDate ? ' is-today' : ''}${otherMonth ? ' other-month' : ''}`} key={`${date || 'empty'}-${index}`}>
            {date && <><span className="day-number">{dateObj.getDate()}</span><div className="day-events">{dayEvents.slice(0, 2).map((event) => <button type="button" key={event.id} className={`calendar-event ${eventColors[event.category] || 'blue'}`} onClick={() => onEdit(event)} title={`${event.time} ${event.title}`}><span>{event.time}</span> {event.title}</button>)}{dayEvents.length > 2 && <span className="more-events">+{dayEvents.length - 2} további</span>}</div></>}
          </div>
        })}</div></div>
        <div className="calendar-legend"><span><i className="legend-dot lavender" />Randi</span><span><i className="legend-dot blue" />Otthon</span><span><i className="legend-dot peach" />Barátok</span><span><i className="legend-dot mint" />Munka</span><span><i className="legend-dot gold" />Mérföldkő</span></div>
      </section>
      <section className="surface-card calendar-agenda"><div className="card-heading"><div><div className="card-kicker">KÖZELEG</div><h3>Programok a naptárban</h3></div><span className="agenda-count">{monthEvents.length} program</span></div>{monthEvents.length ? monthEvents.map((event) => <button type="button" className="agenda-row" key={event.id} onClick={() => onEdit(event)}><span className={`agenda-date ${eventColors[event.category] || 'blue'}`}><strong>{new Date(`${event.date}T12:00:00`).getDate()}</strong><small>{new Date(`${event.date}T12:00:00`).toLocaleDateString('hu-HU', { month: 'short' })}</small></span><span className="agenda-copy"><strong>{event.title}</strong><small>{dateLabel(event.date, { weekday: 'long', month: 'long', day: 'numeric' })} · {event.time}</small></span><ArrowRight size={16} /></button>) : <div className="empty-state">Még nincs program erre a hónapra. Tervezzetek valami szépet!</div>}</section>
    </div>
  )
}

function ShoppingPage({ syncReady, items, completedItems, purchaseHistory, filter, setFilter, onAdd, onEdit, onToggle, onAddPurchased, onReturnPurchase, onDeletePurchase, onClear }) {
  const [sortByName, setSortByName] = useState(false)
  const [expandedDates, setExpandedDates] = useState(() => new Set())
  const [addingToDate, setAddingToDate] = useState('')
  const [historyDraft, setHistoryDraft] = useState({ name: '', category: 'Produce' })
  const categories = ['All items', 'Produce', 'Dairy & eggs', 'Bakery', 'Snacks']
  const visible = items.filter((item) => filter === 'All items' || item.category === filter)
  if (sortByName) visible.sort((a, b) => a.name.localeCompare(b.name))
  const remaining = visible.filter((item) => !item.done)
  const done = visible.filter((item) => item.done)
  const historyByDate = purchaseHistory.reduce((grouped, purchase) => {
    const date = getPurchaseDate(purchase)
    if (!date) return grouped
    grouped[date] = [...(grouped[date] || []), purchase]
    return grouped
  }, {})
  const purchaseDays = Object.entries(historyByDate).sort(([firstDate], [secondDate]) => secondDate.localeCompare(firstDate))
  const toggleDate = (date) => setExpandedDates((current) => {
    const next = new Set(current)
    if (next.has(date)) next.delete(date)
    else next.add(date)
    return next
  })
  const submitHistoryItem = (event, date) => {
    event.preventDefault()
    if (!historyDraft.name.trim()) return
    onAddPurchased(historyDraft.name.trim(), historyDraft.category, date)
    setHistoryDraft({ name: '', category: 'Produce' })
    setAddingToDate('')
    setExpandedDates((current) => new Set(current).add(date))
  }
  return <div className="shopping-page">
    <PageHeading eyebrow="EGY HASZNOS KIS LISTA" title="Bevásárlólista" description="Közös lista, hogy semmi ne maradjon otthon."><button type="button" className="primary-button" onClick={onAdd}><Plus size={17} /> Új tétel</button></PageHeading>
    <div className="shopping-layout"><section className="surface-card shopping-card">
      <div className="shopping-card-top"><div><div className="card-kicker">A KÖZÖS LISTÁTOK</div><h3>{items.length - completedItems} tétel van hátra</h3></div><button type="button" className="icon-button" aria-label="ABC-sorrend váltása" title={sortByName ? 'Eredeti sorrend' : 'Rendezés ABC-sorrendben'} onClick={() => setSortByName(!sortByName)}><ArrowDownUp size={17} /></button></div>
      <div className="shopping-filter">{categories.map((category) => <button type="button" key={category} className={filter === category ? 'selected' : ''} onClick={() => setFilter(category)}>{category === 'All items' ? 'Minden tétel' : formatShoppingCategory(category)}</button>)}</div>
      <div className="shopping-list-section"><div className="list-section-label"><span>MÉG BE KELL SZEREZNI</span><span>{remaining.length}</span></div>{remaining.length ? remaining.map((item) => <ShoppingRow key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} />) : <div className="small-empty">Minden megvan — szép munka!</div>}</div>
      <div className="shopping-list-section bought-section"><div className="list-section-label"><span>MÁR A KOSÁRBAN</span><span>{done.length}</span></div>{done.length ? done.map((item) => <ShoppingRow key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} />) : <div className="small-empty">Még üres a kosár.</div>}</div>
      {completedItems > 0 && <button type="button" className="clear-completed" onClick={onClear}>Kipipált tételek törlése</button>}
      <section className="purchase-history" aria-labelledby="purchase-history-title">
        <div className="purchase-history-heading"><div><div className="card-kicker">BEVÁSÁRLÁSI ELŐZMÉNYEK</div><h3 id="purchase-history-title">Korábbi vásárlások</h3></div><span className="agenda-count">{purchaseHistory.length} tétel</span></div>
        {purchaseDays.length ? <div className="purchase-days">{purchaseDays.map(([date, purchases]) => {
          const expanded = expandedDates.has(date)
          return <section className={`purchase-day${expanded ? ' expanded' : ''}`} key={date}>
            <button type="button" className="purchase-day-toggle" aria-expanded={expanded} aria-controls={`purchase-day-${date}`} onClick={() => toggleDate(date)}>
              <span className="purchase-day-copy"><strong>{dateLabel(date, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</strong><small>{purchases.length} megvásárolt tétel</small></span>
              <span className="purchase-day-count">{purchases.length}</span><ChevronDown size={16} />
            </button>
            {expanded && <div className="purchase-day-content" id={`purchase-day-${date}`}>
              {purchases.slice().sort((first, second) => second.purchasedAt.localeCompare(first.purchasedAt)).map((purchase) => {
                const buyerName = purchase.purchasedBy?.name || 'Ismeretlen profil'
                const buyerInitial = getFirstName(buyerName).charAt(0).toLocaleUpperCase('hu-HU')
                const purchasedAt = new Date(purchase.purchasedAt)
                const time = Number.isNaN(purchasedAt.getTime()) ? '' : purchasedAt.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })
                return <div className="purchase-row" key={purchase.id}>
                  <span className="purchase-buyer-avatar" style={{ backgroundColor: purchase.purchasedBy?.color || '#86a9d2' }}>{buyerInitial}</span>
                  <span className="purchase-row-copy"><strong>{purchase.name}</strong><small>{formatShoppingCategory(purchase.category)}{time ? ` · ${time}` : ''} · {buyerName}</small></span>
                  <span className="purchase-row-actions">
                    <button type="button" className="more-button purchase-edit-button" aria-label={`${purchase.name} szerkesztése`} title="Tétel szerkesztése" onClick={() => onEdit({ id: purchase.itemId, historyId: purchase.id, name: purchase.name, category: purchase.category, done: true })}><MoreHorizontal size={18} /></button>
                    <button type="button" className="purchase-return-button" onClick={() => onReturnPurchase(purchase)}><ArrowLeft size={14} /><span>Vissza a listára</span></button>
                    <button type="button" className="more-button purchase-delete-button" aria-label={`${purchase.name} törlése az előzményekből`} title="Törlés az előzményekből" onClick={() => onDeletePurchase(purchase)}><X size={16} /></button>
                  </span>
                </div>
              })}
              {addingToDate === date ? <form className="purchase-add-form" onSubmit={(event) => submitHistoryItem(event, date)}>
                <label>Megvásárolt tétel<input autoFocus value={historyDraft.name} onChange={(event) => setHistoryDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Például: Friss eper" required /></label>
                <label>Kategória<StyledSelect label="Kategória" value={historyDraft.category} onChange={(category) => setHistoryDraft((current) => ({ ...current, category }))} options={['Produce', 'Dairy & eggs', 'Bakery', 'Snacks', 'Pantry', 'Other'].map((category) => ({ value: category, label: formatShoppingCategory(category) }))} /></label>
                <div className="purchase-add-actions"><button type="button" className="secondary-button" onClick={() => setAddingToDate('')}>Mégse</button><button type="submit" className="primary-button"><Plus size={14} /> Hozzáadás</button></div>
              </form> : <button type="button" className="purchase-add-button" onClick={() => { setAddingToDate(date); setHistoryDraft({ name: '', category: 'Produce' }) }}><Plus size={14} /> Megvásárolt tétel hozzáadása ehhez a naphoz</button>}
            </div>}
          </section>
        })}</div> : <div className="purchase-history-empty">A kipipált tételek vásárlási napként jelennek meg itt.</div>}
      </section>
    </section>
    <aside className="shopping-side"><section className="surface-card basket-card"><div className="basket-illustration"><ShoppingBasket size={31} strokeWidth={1.4} /></div><div className="card-kicker">BEVÁSÁRLÁSI TIPPEK</div><h3>Jó dolgok<br />kerülnek a listára.</h3><p>Vásárlás közben pipáljátok ki a tételeket. A közös lista a bejelentkezett fiókotokhoz tartozik.</p><div className="basket-bottom"><span>Közös lista</span><span><span className="status-dot" /> Naprakész</span></div></section><div className="local-note compact-note"><CircleHelp size={14} /><span>{syncReady ? 'A lista szinkronizálva van a közös térrel.' : 'A lista jelenleg csak helyi előnézet. A közös szinkronizáláshoz jelentkezzetek be.'}</span></div></aside></div>
  </div>
}

function ShoppingRow({ item, onToggle, onEdit }) {
  return <div className={`shopping-row${item.done ? ' shopping-row-done' : ''}`}><button type="button" className={`shopping-check${item.done ? ' checked' : ''}`} aria-label={item.done ? `${item.name} visszajelölése` : `${item.name} kipipálása`} onClick={() => onToggle(item.id)}>{item.done && <Check size={14} />}</button><button type="button" className="shopping-item-copy" onClick={() => onEdit(item)}><strong>{item.name}</strong><span>{formatShoppingCategory(item.category)}</span></button><button type="button" className="more-button" aria-label={`${item.name} szerkesztése`} onClick={() => onEdit(item)}><MoreHorizontal size={19} /></button></div>
}

function TasksPage({ syncReady, tasks, user, onAdd, onEdit, onToggle }) {
  const [activeTab, setActiveTab] = useState('tasks')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const youName = user?.name ? getFirstName(user.name) : 'Te'
  const partnerName = user?.partner ? getFirstName(user.partner) : 'Párod'
  const completedByYou = tasks.filter((task) => task.done && task.assignee === 'You').length
  const completedByPartner = tasks.filter((task) => task.done && task.assignee === 'Alex').length
  const totalCompleted = completedByYou + completedByPartner
  const youShare = totalCompleted ? (completedByYou / totalCompleted) * 100 : 50
  const filteredTasks = assigneeFilter === 'all' ? tasks : tasks.filter((task) => task.assignee === assigneeFilter)
  const openTasks = filteredTasks.filter((task) => !task.done).sort((a, b) => a.due.localeCompare(b.due))
  const doneTasks = filteredTasks.filter((task) => task.done)
  const overdue = openTasks.filter((task) => task.due < localDate(today)).length
  const selectAssignee = (assignee) => {
    setAssigneeFilter(assignee)
    setActiveTab('tasks')
  }
  return <div className="tasks-page">
    <PageHeading eyebrow="KETTEN EGY CSAPAT VAGYTOK" title="Apró közös teendők" description="Jó érzés együtt haladni a mindennapokkal."><button type="button" className="primary-button" onClick={onAdd}><Plus size={17} /> Új teendő</button></PageHeading>
    <div className="task-tabs" role="tablist" aria-label="Teendőnézet">
      <button type="button" id="tasks-tab" role="tab" aria-selected={activeTab === 'tasks'} aria-controls="tasks-panel" className={activeTab === 'tasks' ? 'selected' : ''} onClick={() => setActiveTab('tasks')}>Teendők</button>
      <button type="button" id="statistics-tab" role="tab" aria-selected={activeTab === 'statistics'} aria-controls="statistics-panel" className={activeTab === 'statistics' ? 'selected' : ''} onClick={() => setActiveTab('statistics')}>Statisztikák</button>
    </div>
    {activeTab === 'tasks' ? <section id="tasks-panel" role="tabpanel" aria-labelledby="tasks-tab">
      <div className="task-assignee-filters" role="group" aria-label="Teendők szűrése">
        <button type="button" aria-pressed={assigneeFilter === 'all'} className={assigneeFilter === 'all' ? 'selected' : ''} onClick={() => setAssigneeFilter('all')}>Mindkettő</button>
        <button type="button" aria-pressed={assigneeFilter === 'You'} className={assigneeFilter === 'You' ? 'selected you' : 'you'} onClick={() => setAssigneeFilter('You')}>Te</button>
        <button type="button" aria-pressed={assigneeFilter === 'Alex'} className={assigneeFilter === 'Alex' ? 'selected partner' : 'partner'} onClick={() => setAssigneeFilter('Alex')}>Párod</button>
      </div>
      <div className="task-stats-row"><div className="task-stat"><span className="stat-icon blue-soft"><ListTodo size={18} /></span><div><strong>{openTasks.length}</strong><span>Hátravan</span></div></div><div className="task-stat"><span className="stat-icon mint-soft"><CheckCheck size={18} /></span><div><strong>{doneTasks.length}</strong><span>Elkészült</span></div></div><div className="task-stat"><span className="stat-icon peach-soft"><Clock3 size={18} /></span><div><strong>{overdue}</strong><span>Lejárt</span></div></div></div>
      <div className="tasks-layout"><section className="surface-card task-board"><div className="card-heading"><div><div className="card-kicker">RÁTOK VÁR</div><h3>Következő teendők</h3></div><span className="agenda-count">{openTasks.length} nyitott</span></div>{openTasks.length ? openTasks.map((task) => <FullTaskRow key={task.id} task={task} onToggle={onToggle} onEdit={onEdit} />) : <div className="empty-state">{assigneeFilter === 'all' || tasks.every((task) => task.done) ? 'Minden elkészült. Pihenjetek egy kicsit együtt!' : 'Nincs hátralévő teendő ennél a szűrőnél.'}</div>}</section><aside className="surface-card task-together-card"><div className="note-icon"><Heart size={18} fill="currentColor" /></div><div className="card-kicker">EGYÜTT KÖNNYEBB</div><h3>Kis összefogással<br />sokat elértek.</h3><p>Osszátok meg a feladatokat, örüljetek az apró sikereknek, és szánjatok időt egymásra.</p><div className="team-avatars"><span className="avatar avatar-sam">{youName[0]?.toLocaleUpperCase('hu-HU') || 'T'}</span><span className="avatar avatar-alex">{partnerName[0]?.toLocaleUpperCase('hu-HU') || 'P'}</span><span>mindig együtt</span></div></aside></div>
      {doneTasks.length > 0 && <section className="surface-card completed-tasks"><div className="card-heading"><div><div className="card-kicker">ÜGYESEN HALADTOK</div><h3>Már el is készült</h3></div><span className="agenda-count">{doneTasks.length} kész</span></div>{doneTasks.map((task) => <FullTaskRow key={task.id} task={task} onToggle={onToggle} onEdit={onEdit} />)}</section>}
    </section> : <section id="statistics-panel" className="surface-card task-statistics" role="tabpanel" aria-labelledby="statistics-tab">
      <div className="card-heading"><div><div className="card-kicker">EGYÜTT ELÉRT SIKEREK</div><h3>Teljesített feladatok</h3></div><span className="agenda-count">{totalCompleted} összesen</span></div>
      <div className="task-completion-summary">
        <div className={`task-completion-chart${totalCompleted ? '' : ' empty'}`} style={totalCompleted ? { background: `conic-gradient(#86a9d2 0 ${youShare}%, #edb8a5 ${youShare}% 100%)` } : undefined} role="img" aria-label={`Teljesítések: ${youName} ${completedByYou}, ${partnerName} ${completedByPartner}`}>
          <div className="task-completion-center"><strong>{totalCompleted}</strong><span>kész összesen</span></div>
        </div>
        <div className="task-completion-people">
          <button type="button" className="task-completion-person you" aria-pressed={assigneeFilter === 'You'} onClick={() => selectAssignee('You')}>
            <span className="task-completion-avatar">{youName[0]?.toLocaleUpperCase('hu-HU') || 'T'}</span><span className="task-completion-name"><strong>{youName}</strong><small>Te</small></span><strong className="task-completion-count">{completedByYou}</strong>
          </button>
          <button type="button" className="task-completion-person partner" aria-pressed={assigneeFilter === 'Alex'} onClick={() => selectAssignee('Alex')}>
            <span className="task-completion-avatar">{partnerName[0]?.toLocaleUpperCase('hu-HU') || 'P'}</span><span className="task-completion-name"><strong>{partnerName}</strong><small>Párod</small></span><strong className="task-completion-count">{completedByPartner}</strong>
          </button>
          <button type="button" className="task-completion-all" onClick={() => selectAssignee('all')}>Mindkettő feladatai <ArrowRight size={14} /></button>
        </div>
      </div>
    </section>}
    <div className="local-note"><CircleHelp size={14} /><span>{syncReady ? 'A teendők szinkronizálva vannak a közös térrel.' : 'A teendők jelenleg csak helyi előnézetben láthatók. Jelentkezzetek be a közös szinkronizáláshoz.'}</span></div>
  </div>
}

function FullTaskRow({ task, onToggle, onEdit }) {
  const isOverdue = !task.done && task.due < localDate(today)
  return <div className={`full-task-row${task.done ? ' task-done' : ''}`}><button type="button" className={`task-check${task.done ? ' checked' : ''}`} aria-label={task.done ? 'Teendő visszaállítása' : 'Teendő kipipálása'} onClick={() => onToggle(task.id)}>{task.done && <Check size={13} />}</button><button type="button" className="full-task-copy" onClick={() => onEdit(task)}><strong>{task.title}</strong><span className={isOverdue ? 'overdue' : ''}><Clock3 size={13} />{isOverdue ? 'Lejárt' : task.due === localDate(today) ? 'Határidő: ma' : `Határidő: ${dateLabel(task.due, { month: 'short', day: 'numeric' })}`}</span></button><span className="assigned-to"><span className={`assignee-pill ${task.assignee === 'You' ? 'assignee-you' : ''}`}>{task.assignee === 'You' ? 'S' : 'Á'}</span><small>{formatAssignee(task.assignee)}</small></span><button type="button" className="more-button" aria-label={`${task.title} szerkesztése`} onClick={() => onEdit(task)}><MoreHorizontal size={19} /></button></div>
}

function ProfilePage({ user, inviteCode, syncReady, darkMode, setDarkMode, onSaveProfile, onSignOut, onLogin, onRegister }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ name: user?.name || '', partner: user?.partner || '', email: user?.email || '' })
  const [error, setError] = useState('')
  const changeDraft = (field, value) => setDraft((current) => ({ ...current, [field]: value }))
  const cancelEdit = () => {
    setDraft({ name: user?.name || '', partner: user?.partner || '', email: user?.email || '' })
    setError('')
    setEditing(false)
  }
  const saveEdit = async (event) => {
    event.preventDefault()
    if (!draft.name.trim() || !draft.email.trim()) {
      setError('Add meg a nevedet és az e-mail-címedet.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setError('Ellenőrizd az e-mail-cím formátumát.')
      return
    }
    const saved = await onSaveProfile({ ...user, name: draft.name.trim(), email: draft.email.trim() })
    if (saved) {
      setError('')
      setEditing(false)
    }
  }
  return <div className="profile-page"><PageHeading eyebrow="TI KETTEN" title="A ti teretek" description="Egy meghitt kis sarok a közös életetekhez." />
    <section className="profile-hero surface-card"><div className="profile-cover"><div className="cover-sparkle sparkle-a">✦</div><div className="cover-sparkle sparkle-b">✧</div><div className="cover-heart"><Heart size={36} fill="currentColor" /></div></div><div className="profile-couple"><div className="couple-avatars"><span className="avatar avatar-sam">{getFirstName(user?.name)?.[0] || 'S'}</span><span className="avatar avatar-alex">{getFirstName(user?.partner)?.[0] || 'Á'}</span><span className="couple-heart"><Heart size={15} fill="currentColor" /></span></div><div><h2>{user ? `${user.name} és ${user.partner}` : 'A mi kis világunk'}</h2><p>A közös teretek, csak kettőtöknek.</p></div><button type="button" className="secondary-button" onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun size={16} /> : <Moon size={16} />}{darkMode ? 'Világos téma' : 'Sötét téma'}</button></div></section>
    <div className="profile-grid"><section className="surface-card account-card"><div className="card-heading"><div><div className="card-kicker">A FIÓKOD</div><h3>Személyes adatok</h3></div>{user && <button type="button" className="icon-button" aria-label="Személyes adatok szerkesztése" title="Személyes adatok szerkesztése" aria-pressed={editing} onClick={() => { setEditing(!editing); setError(''); setDraft({ name: user.name, partner: user.partner, email: user.email }) }}><Settings2 size={18} /></button>}</div>{user ? editing ? <form className="profile-edit-form" onSubmit={saveEdit} noValidate>
      <label>A te neved<input value={draft.name} onChange={(event) => changeDraft('name', event.target.value)} required /></label>
      <div className="account-detail"><span className="detail-icon"><Heart size={17} /></span><div><small>A párod neve</small><strong>{user.partner || 'Még nincs csatlakozva'}</strong></div></div>
      <label>E-mail<input type="email" value={draft.email} onChange={(event) => changeDraft('email', event.target.value)} required /></label>
      {error && <div className="form-error">{error}</div>}
      <div className="profile-buttons"><button type="button" className="secondary-button" onClick={cancelEdit}>Mégse</button><button type="submit" className="primary-button">Mentés <Check size={15} /></button></div>
    </form> : <><div className="account-detail"><span className="detail-icon"><Users size={17} /></span><div><small>A te neved</small><strong>{user.name}</strong></div></div><div className="account-detail"><span className="detail-icon"><Heart size={17} /></span><div><small>A párod neve</small><strong>{user.partner}</strong></div></div><div className="account-detail"><span className="detail-icon"><span className="email-symbol">@</span></span><div><small>E-mail</small><strong>{user.email}</strong></div></div>{inviteCode && <div className="account-detail"><span className="detail-icon"><Users size={17} /></span><div><small>Meghívókód a párodnak</small><strong>{inviteCode}</strong></div></div>}<div className="profile-buttons"><button type="button" className="secondary-button" onClick={onSignOut}><LogOut size={15} /> Kijelentkezés</button><button type="button" className="text-button" onClick={onRegister}>Másik fiók létrehozása</button></div></> : <div className="auth-placeholder"><p>Fiók nélkül böngészed a Together alkalmazást. Regisztrálj vagy jelentkezz be, hogy létrehozd a közös tereteket.</p><div className="profile-buttons"><button type="button" className="primary-button" onClick={onRegister}>Fiók létrehozása</button><button type="button" className="secondary-button" onClick={onLogin}>Bejelentkezés</button></div></div>}</section><section className="surface-card privacy-card"><div className="privacy-icon"><Heart size={19} /></div><div className="card-kicker">ADATVÉDELMI TUDNIVALÓ</div><h3>A közös teretek csak a tietek.</h3><p>{syncReady ? 'A közös teretek adatai a Supabase-ben tárolódnak, és a másik bejelentkezett tag eszközén is elérhetők.' : 'A közös adatok megosztásához jelentkezzetek be, és kapcsoljátok össze a két fiókot meghívókóddal.'}</p><div className="privacy-status"><span className="status-dot" /> {syncReady ? 'Közös tér szinkronizálva' : 'Nincs aktív közös szinkronizálás'}</div></section></div>
    <div className="local-note"><CircleHelp size={14} /><span>{syncReady ? 'A bejelentkezés és a közös adatok szinkronizálása aktív.' : 'Vendég módban a módosítások csak ezen az eszközön tárolódnak.'}</span></div>
  </div>
}

function StyledSelect({ value, options, onChange, label }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  useEffect(() => {
    const closeOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])
  const selected = options.find((option) => option.value === value)
  return <div className="styled-select" ref={containerRef}>
    <button type="button" className={`styled-select-trigger${open ? ' open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span>{selected?.label || value}</span><ChevronDown size={16} />
    </button>
    {open && <div className="styled-select-menu" role="listbox" aria-label={label}>{options.map((option) => <button type="button" role="option" aria-selected={value === option.value} className={value === option.value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}>{option.label}{value === option.value && <Check size={14} />}</button>)}</div>}
  </div>
}

function WheelColumn({ label, options, value, onChange }) {
  const listRef = useRef(null)
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = selectedIndex * 44
  }, [selectedIndex, options.length])
  const handleScroll = (event) => {
    const nextIndex = Math.min(options.length - 1, Math.max(0, Math.round(event.currentTarget.scrollTop / 44)))
    if (options[nextIndex] && options[nextIndex].value !== value) onChange(options[nextIndex].value)
  }
  return <div className="wheel-column">
    <span className="wheel-label">{label}</span>
    <div className="wheel-list" ref={listRef} onScroll={handleScroll} role="listbox" aria-label={label} aria-activedescendant={`${label}-${value}`}>
      {options.map((option) => <div id={`${label}-${option.value}`} role="option" aria-selected={option.value === value} className={`wheel-option${option.value === value ? ' selected' : ''}`} key={option.value}>{option.label}</div>)}
    </div>
  </div>
}

function WheelPicker({ type, value, onConfirm, onCancel }) {
  const parts = type === 'date' ? value.split('-').map(Number) : value.split(':').map(Number)
  const [year, setYear] = useState(parts[0] || today.getFullYear())
  const [month, setMonth] = useState((parts[1] || 1) - 1)
  const [day, setDay] = useState(parts[2] || 1)
  const [hour, setHour] = useState(parts[0] || 0)
  const [minute, setMinute] = useState(parts[1] || 0)
  const dateDays = type === 'date' ? new Date(year, month + 1, 0).getDate() : 0
  const days = Array.from({ length: dateDays }, (_, index) => ({ value: `${index + 1}`, label: `${index + 1}` }))
  const years = Array.from({ length: 111 }, (_, index) => {
    const yearValue = today.getFullYear() - 100 + index
    return { value: `${yearValue}`, label: `${yearValue}` }
  })
  const months = Array.from({ length: 12 }, (_, index) => ({
    value: `${index}`,
    label: new Date(2024, index, 1).toLocaleDateString('hu-HU', { month: 'long' }),
  }))
  const hours = Array.from({ length: 24 }, (_, index) => ({ value: `${index}`, label: `${index}`.padStart(2, '0') }))
  const minutes = Array.from({ length: 60 }, (_, index) => ({ value: `${index}`, label: `${index}`.padStart(2, '0') }))
  const padded = (number) => `${number}`.padStart(2, '0')
  const confirm = () => {
    if (type === 'date') {
      const safeDay = Math.min(day, dateDays)
      onConfirm(`${year}-${padded(month + 1)}-${padded(safeDay)}`)
    } else {
      onConfirm(`${padded(hour)}:${padded(minute)}`)
    }
  }
  return <div className="wheel-picker">
    <div className="wheel-picker-heading"><button type="button" className="picker-back" onClick={onCancel}><ArrowLeft size={15} /> Vissza</button><span>{type === 'date' ? 'Dátum kiválasztása' : 'Időpont kiválasztása'}</span></div>
    <div className={`wheel-columns${type === 'time' ? ' time-wheels' : ' date-wheels'}`}>
      {type === 'date' ? <>
        <WheelColumn label="Év" options={years} value={`${year}`} onChange={(next) => setYear(Number(next))} />
        <WheelColumn label="Hónap" options={months} value={`${month}`} onChange={(next) => setMonth(Number(next))} />
        <WheelColumn label="Nap" options={days} value={`${Math.min(day, dateDays)}`} onChange={(next) => setDay(Number(next))} />
      </> : <>
        <WheelColumn label="Óra" options={hours} value={`${hour}`} onChange={(next) => setHour(Number(next))} />
        <span className="wheel-time-colon">:</span>
        <WheelColumn label="Perc" options={minutes} value={`${minute}`} onChange={(next) => setMinute(Number(next))} />
      </>}
    </div>
    <div className="wheel-picker-footer"><button type="button" className="secondary-button" onClick={onCancel}>Mégse</button><button type="button" className="primary-button" onClick={confirm}>Kész <Check size={15} /></button></div>
  </div>
}


function formatPickerDate(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' })
}

function Modal({ modal, events = [], onClose, onSaveEvent, onSaveItem, onSaveTask, onSaveCountdown, onDeleteCountdown, onDelete, onAuthenticate }) {
  const [form, setForm] = useState(() => {
    if (modal.type === 'event') return modal.record || { title: '', date: localDate(today), time: '18:00', category: 'date', description: '' }
    if (modal.type === 'item') return modal.record || { name: '', category: 'Produce' }
    if (modal.type === 'task') return modal.record || { title: '', due: localDate(today), assignee: 'You' }
    if (modal.type === 'countdown') return modal.record
      ? { ...modal.record, eventId: modal.record.eventId || 'new' }
      : { title: '', date: offsetDate(30), time: '18:00', eventId: 'new' }
   return { name: '', email: '', password: '', inviteCode: '' }
  })
  const [authMode, setAuthMode] = useState(modal.mode || 'login')
  const [error, setError] = useState('')
  const [picker, setPicker] = useState(null)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const isEdit = Boolean(modal.record?.id)
  const titles = { event: isEdit ? 'Program szerkesztése' : 'Új esemény', item: isEdit ? 'Tétel szerkesztése' : 'Új tétel a listára', task: isEdit ? 'Teendő szerkesztése' : 'Új teendő', countdown: isEdit ? 'Mérföldkő szerkesztése' : 'Közös mérföldkő' }
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (picker) setPicker(null)
      else onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, picker])
  const submit = (event) => {
    event.preventDefault()
    if (modal.type === 'auth') {
      if (authMode === 'register' && !form.name.trim()) return setError('A folytatáshoz add meg a neved.')
      if (authMode === 'register' && form.password.length < 6) return setError('A jelszó legalább 6 karakterből álljon.')
      onAuthenticate(form, authMode)
      return
    }
    if (modal.type === 'event') onSaveEvent(form)
    if (modal.type === 'item') onSaveItem(form)
    if (modal.type === 'task') onSaveTask(form)
    if (modal.type === 'countdown') onSaveCountdown(form)
  }
  return <div className={`modal-backdrop${modal.closing ? ' closing' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`modal-card${modal.closing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div className="modal-heading"><div><div className="card-kicker">{modal.type === 'auth' ? 'A MI KIS VILÁGUNK' : isEdit ? 'ALAKÍTSD KEDVEDRE' : 'EGY KIS KÖZÖS TERV'}</div><h2 id="modal-title">{modal.type === 'auth' ? (authMode === 'login' ? 'Jó újra látni!' : 'Fiók létrehozása') : titles[modal.type]}</h2></div><button type="button" className="icon-button" aria-label="Ablak bezárása" onClick={onClose}><X size={19} /></button></div>
    {picker ? <WheelPicker type={picker.type} value={form[picker.field]} onConfirm={(value) => { update(picker.field, value); setPicker(null) }} onCancel={() => setPicker(null)} /> : modal.type === 'auth' ? <form className="modal-form" onSubmit={submit} noValidate>
      {authMode === 'register' && <label>A neved<input autoFocus value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Például: Illés Levente" required /></label>}
      <label>E-mail<input autoFocus={authMode === 'login'} type="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="nev@pelda.hu" required /></label>
      <label>Jelszó<input type="password" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={authMode === 'login' ? 'Add meg a jelszavad' : 'Legalább 6 karakter'} required /></label>
      {authMode === 'register' && <>
  <label>
    Meghívókód <span className="optional">(nem kötelező)</span>
    <input
      value={form.inviteCode || ''}
      onChange={(event) => update('inviteCode', event.target.value.toUpperCase())}
      placeholder="A párodtól kapott kód"
    />
  </label>
  <div className="modal-disclaimer">
    Ha üresen hagyod, új közös teret hozol létre. Ha megadod a párod meghívókódját, csatlakozol az ő közös teréhez. E-mail-megerősítés esetén a beállítás az első bejelentkezéskor folytatódik.
  </div>
</>}
     {error && <div className="form-error">{error}</div>}
      <button type="submit" className="primary-button modal-submit">{authMode === 'login' ? 'Bejelentkezés' : 'Fiók létrehozása'} <ArrowRight size={16} /></button>
      <button type="button" className="auth-switch" onClick={() => { setError(''); setAuthMode(authMode === 'login' ? 'register' : 'login') }}>{authMode === 'login' ? 'Új vagy itt? Hozz létre egy fiókot' : 'Már van fiókod? Jelentkezz be'}</button>
    </form> : <form className="modal-form" onSubmit={submit}>
      {modal.type === 'event' && <>
        <label>Mi a program?<input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Például: Vacsora a kedvenc helyünkön" required /></label>
        <div className="form-row"><label>Dátum<button type="button" className="picker-trigger" onClick={() => setPicker({ type: 'date', field: 'date' })}><span>{formatPickerDate(form.date)}</span><CalendarDays size={16} /></button></label><label>Időpont<button type="button" className="picker-trigger" onClick={() => setPicker({ type: 'time', field: 'time' })}><span>{form.time}</span><Clock3 size={16} /></button></label></div>
        <label>Apró részlet <span className="optional">(nem kötelező)</span><textarea rows="3" value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Mit szeretnétek észben tartani?" /></label>
        <label>Program típusa<StyledSelect label="Program típusa" value={form.category} onChange={(value) => update('category', value)} options={[{ value: 'date', label: 'Randi' }, { value: 'home', label: 'Otthon' }, { value: 'social', label: 'Barátok és család' }, { value: 'work', label: 'Munka' }, { value: 'milestone', label: 'Mérföldkő' }]} /></label>
      </>}
      {modal.type === 'countdown' && <>
        <label>Mérföldkő neve<input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Például: Az első közös otthonunk" required /></label>
        <div className="countdown-suggestions" aria-label="Gyors ötletek">{milestoneIdeas.map((idea) => <button type="button" key={idea} className={form.title === idea ? 'selected' : ''} onClick={() => update('title', idea)}>{idea}</button>)}</div>
        <div className="form-row"><label>Dátum<button type="button" className="picker-trigger" onClick={() => setPicker({ type: 'date', field: 'date' })}><span>{formatPickerDate(form.date)}</span><CalendarDays size={16} /></button></label><label>Időpont<button type="button" className="picker-trigger" onClick={() => setPicker({ type: 'time', field: 'time' })}><span>{form.time}</span><Clock3 size={16} /></button></label></div>
        <label>Kapcsolódó naptáresemény<StyledSelect label="Kapcsolódó naptáresemény" value={form.eventId} onChange={(eventId) => {
          const selectedEvent = events.find((event) => event.id === eventId)
          if (selectedEvent) setForm((current) => ({ ...current, eventId, title: selectedEvent.title, date: selectedEvent.date, time: selectedEvent.time }))
          else update('eventId', 'new')
        }} options={[{ value: 'new', label: 'Új mérföldkő-esemény' }, ...events.map((event) => ({ value: event.id, label: `${event.title} · ${dateLabel(event.date, { month: 'short', day: 'numeric' })}` }))]} /></label>
        <div className="countdown-sync-note"><CalendarDays size={14} /><span>{form.eventId === 'new' ? 'Mentéskor automatikusan bekerül a naptárba.' : 'A kiválasztott naptáreseménnyel szinkronban lesz.'}</span></div>
      </>}
      {modal.type === 'item' && <><label>Mi kerüljön a listára?<input autoFocus value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Például: Friss eper" required /></label><label>Kategória<StyledSelect label="Kategória" value={form.category} onChange={(value) => update('category', value)} options={['Produce', 'Dairy & eggs', 'Bakery', 'Snacks', 'Pantry', 'Other'].map((category) => ({ value: category, label: formatShoppingCategory(category) }))} /></label></>}
      {modal.type === 'task' && <><label>Mi a teendő?<input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Például: Vedd át a ruhákat a tisztítóból" required /></label><div className="form-row"><label>Határidő<button type="button" className="picker-trigger" onClick={() => setPicker({ type: 'date', field: 'due' })}><span>{formatPickerDate(form.due)}</span><CalendarDays size={16} /></button></label><label>Ki intézi?<StyledSelect label="Ki intézi?" value={form.assignee} onChange={(value) => update('assignee', value)} options={[{ value: 'You', label: 'Te' }, { value: 'Alex', label: 'A párod' }]} /></label></div></>}
      <div className="modal-footer">{isEdit && <button type="button" className="delete-button" onClick={() => modal.type === 'countdown' ? onDeleteCountdown() : onDelete(modal.type, form.id)}>Törlés</button>}<button type="button" className="secondary-button" onClick={onClose}>Mégse</button><button type="submit" className="primary-button">{isEdit ? 'Módosítások mentése' : 'Hozzáadás'} <Check size={15} /></button></div>
    </form>}
  </section></div>
}

export default App