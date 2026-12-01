import { useEffect } from 'react'
import { Spinner } from './components/Field'
import { useAuth } from './lib/auth'
import { useRouter } from './lib/router'
import Account from './pages/Account'
import AdminCinemas from './pages/AdminCinemas'
import AdminDashboard from './pages/AdminDashboard'
import AdminMovieForm from './pages/AdminMovieForm'
import AdminMovies from './pages/AdminMovies'
import AdminPricing from './pages/AdminPricing'
import AdminReports from './pages/AdminReports'
import AdminReviews from './pages/AdminReviews'
import AdminUsers from './pages/AdminUsers'
import Booking from './pages/Booking'
import Checkout from './pages/Checkout'
import CustomerDashboard from './pages/CustomerDashboard'
import Forbidden from './pages/Forbidden'
import ForgotPassword from './pages/ForgotPassword'
import Home from './pages/Home'
import Login from './pages/Login'
import MovieDetail from './pages/MovieDetail'
import Movies from './pages/Movies'
import MyTickets from './pages/MyTickets'
import NotFound from './pages/NotFound'
import Notifications from './pages/Notifications'
import Register from './pages/Register'
import Ticket from './pages/Ticket'

function Redirect({ to }) {
  const { navigate } = useRouter()

  useEffect(() => {
    navigate(to, { replace: true })
  }, [to, navigate])

  return <Spinner label="Đang chuyển hướng…" />
}

function Guard({ user, ready, allow, children }) {
  if (!ready) return <Spinner label="Đang kiểm tra phiên đăng nhập…" />
  if (!user) return <Login />
  if (allow && allow !== 'any' && !allow()) return <Forbidden />
  return children
}

export default function App() {
  const { path } = useRouter()
  const { user, ready, isAdmin } = useAuth()

  if (!ready) return <Spinner label="Đang kiểm tra phiên đăng nhập…" />

  if (path === '/') return <Home />
  if (path === '/login') return <Login />
  if (path === '/register') return <Register />
  if (path === '/forgot-password') return <ForgotPassword />

  if (path === '/movies') return <Movies />
  const movieMatch = path.match(/^\/movies\/(\d+)$/)
  if (movieMatch) return <MovieDetail id={movieMatch[1]} />

  const bookingMatch = path.match(/^\/booking\/(\d+)$/)
  if (bookingMatch) {
    return (
      <Guard user={user} ready={ready}>
        <Booking showtimeId={bookingMatch[1]} />
      </Guard>
    )
  }

  const checkoutMatch = path.match(/^\/checkout\/([^/]+)$/)
  if (checkoutMatch) {
    return (
      <Guard user={user} ready={ready}>
        <Checkout code={checkoutMatch[1]} />
      </Guard>
    )
  }

  const ticketMatch = path.match(/^\/tickets\/([^/]+)$/)
  if (ticketMatch) {
    return (
      <Guard user={user} ready={ready}>
        <Ticket code={ticketMatch[1]} />
      </Guard>
    )
  }

  if (path === '/my-tickets') {
    return (
      <Guard user={user} ready={ready}>
        <MyTickets />
      </Guard>
    )
  }

  if (path === '/notifications') {
    return (
      <Guard user={user} ready={ready}>
        <Notifications />
      </Guard>
    )
  }

  if (path === '/account') {
    return (
      <Guard user={user} ready={ready}>
        <Account />
      </Guard>
    )
  }

  if (path === '/dashboard') {
    if (!user) return <Login />
    if (isAdmin) return <Redirect to="/admin" />
    return <CustomerDashboard />
  }

  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!user) return <Login />
    if (!isAdmin) return <Forbidden />

    if (path === '/admin') return <AdminDashboard />
    if (path === '/admin/movies') return <AdminMovies />
    if (path === '/admin/movies/new') return <AdminMovieForm />
    const editMatch = path.match(/^\/admin\/movies\/(\d+)\/edit$/)
    if (editMatch) return <AdminMovieForm id={editMatch[1]} />
    if (path === '/admin/cinemas') return <AdminCinemas />
    if (path === '/admin/seats') return <Redirect to="/admin/pricing" />
    if (path === '/admin/pricing') return <AdminPricing />
    if (path === '/admin/reviews') return <AdminReviews />
    if (path === '/admin/reports') return <AdminReports />
    if (path === '/admin/users') return <AdminUsers />
  }

  return <NotFound />
}
