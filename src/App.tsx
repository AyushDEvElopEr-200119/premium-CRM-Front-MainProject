import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useTheme } from './theme/ThemeContext'
import { usePage } from './lib/route'
import GlassDashboard from './layouts/glass/GlassDashboard'
import LoginPage from './admin/LoginPage'
import { useAdmin } from './admin/store'
import ContractSignPage, { signToken } from './admin/operators/ContractSignPage'

// One glass layout in two appearances (light and dark). The theme switch is a short
// cross-fade to avoid a hard brightness jump; signing out returns to the login screen.
export default function App() {
  const { theme } = useTheme()
  const { session, authReady, brand, actions } = useAdmin()
  const [page, setPage] = usePage()
  // A contract signing link works without signing in
  const token = signToken()
  if (token) return <ContractSignPage token={token} />
  if (!authReady) return null

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${theme}-${session ? 'in' : 'out'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {session ? <GlassDashboard brand={brand} onBrand={actions.setBrand} page={page} onPage={setPage} /> : <LoginPage />}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  )
}
