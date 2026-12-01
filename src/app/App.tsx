import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Landing } from './Landing.tsx'

// Each experience is its own chunk: phones never download the 3D engine.
const TreePage = lazy(() => import('@/features/tree/TreePage.tsx'))
const ControlPage = lazy(() => import('@/features/control/ControlPage.tsx'))
const AdminPage = lazy(() => import('@/features/admin/AdminPage.tsx'))

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="h-full bg-void" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/tree" element={<TreePage />} />
          <Route path="/control" element={<ControlPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
