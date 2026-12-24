import BottomNavigation from '@mui/material/BottomNavigation'
import BottomNavigationAction, { bottomNavigationActionClasses } from '@mui/material/BottomNavigationAction'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import { Link, Outlet, useLocation } from 'react-router'
import { navItems } from '../routes'

/** Matches the current pathname to a nav item, treating nested paths (e.g. /foods/123) and `childPaths` as their parent. */
function activeNavPath(pathname: string): string | false {
  const match = navItems.find(
    (item) =>
      item.childPaths?.includes(pathname) ||
      (item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)),
  )
  return match?.path ?? false
}

export default function AppLayout() {
  const { pathname } = useLocation()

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
        sx={{ position: 'sticky', bottom: 0, pb: 'env(safe-area-inset-bottom)' }}
      >
        <BottomNavigation showLabels value={activeNavPath(pathname)}>
          {navItems.map((item) => (
            <BottomNavigationAction
              key={item.path}
              component={Link}
              to={item.path}
              value={item.path}
              label={item.label}
              icon={item.icon}
              // MUI's 80px minimum width and enlarged selected label don't fit six items on a
              // 360px-wide phone, so let items share the width and keep labels a constant size.
              sx={{
                minWidth: 0,
                px: 0.5,
                [`& .${bottomNavigationActionClasses.label}.${bottomNavigationActionClasses.selected}`]: {
                  fontSize: '0.75rem',
                },
              }}
            />
          ))}
        </BottomNavigation>
      </Paper>
    </Box>
  )
}
