import BottomNavigation from '@mui/material/BottomNavigation'
import BottomNavigationAction, { bottomNavigationActionClasses } from '@mui/material/BottomNavigationAction'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import { Link, Outlet, useLocation } from 'react-router'
import { datedPath, useLogDate } from '../logDate'
import OpenedOnProvider from './OpenedOnProvider'
import { navItems, type NavItem } from '../routes'
import { useTour } from '../tour/TourContext'

/** Matches the current pathname to a nav item, treating nested paths (e.g. /pantry/123) and `childPaths` as their parent. */
function activeNavItem(pathname: string): NavItem | undefined {
  return navItems.find(
    (item) =>
      item.childPaths?.includes(pathname) ||
      (item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)),
  )
}

export default function AppLayout() {
  return (
    <OpenedOnProvider>
      <Layout />
    </OpenedOnProvider>
  )
}

function Layout() {
  const { pathname } = useLocation()
  const { date } = useLogDate()
  const active = activeNavItem(pathname)
  // From one dated tab to another (e.g. Journal ↔ Activity), stay on the same day; other tabs start fresh.
  const linkFor = (item: NavItem) => (active?.dated && item.dated ? datedPath(item.path, date) : item.path)
  // The tour points at the button to tap next: brighter than usual, with the others dimmed and disabled until it's tapped.
  // On its last step nothing is pointed at, and any button ends it.
  const tour = useTour()
  const spotlight = tour.spotlight ?? undefined
  const endsStep = (item: NavItem) => (spotlight === undefined ? tour.step !== null : item.path === spotlight)
  const spotlightStyle = (item: NavItem) =>
    spotlight === undefined
      ? {}
      : item.path === spotlight
        ? { color: 'primary.main', bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.12)', fontWeight: 'bold' }
        : { opacity: 0.45 }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Container
        component="main"
        maxWidth="sm"
        sx={{ flex: 1, pt: 'calc(env(safe-area-inset-top) + 16px)', pb: 2 }}
      >
        <Outlet />
      </Container>

      <Paper
        component="nav"
        elevation={3}
        // Above the page, whose field labels MUI raises (z-index 1) and which would otherwise scroll over the nav;
        // menus, dialogs and snackbars still go above it.
        sx={{ position: 'sticky', bottom: 0, zIndex: 'appBar', pb: 'env(safe-area-inset-bottom)' }}
      >
        <BottomNavigation showLabels value={active?.path ?? false}>
          {navItems.map((item) => (
            <BottomNavigationAction
              key={item.path}
              component={Link}
              to={linkFor(item)}
              value={item.path}
              label={item.label}
              icon={item.icon}
              data-tour={spotlight === undefined ? undefined : item.path === spotlight ? 'spotlight' : 'dimmed'}
              onClick={endsStep(item) ? tour.finishStep : undefined}
              disabled={spotlight !== undefined && item.path !== spotlight}
              // MUI's 80px minimum width and enlarged selected label don't fit six items on a
              // 360px-wide phone, so let items share the width and keep labels a constant size.
              sx={{
                minWidth: 0,
                px: 0.5,
                [`& .${bottomNavigationActionClasses.label}.${bottomNavigationActionClasses.selected}`]: {
                  fontSize: '0.75rem',
                },
                transition: 'opacity 200ms, background-color 200ms',
                ...spotlightStyle(item),
              }}
            />
          ))}
        </BottomNavigation>
      </Paper>
    </Box>
  )
}
