import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { StudioProvider } from './state/StudioContext'
import HomePage from './pages/HomePage'
import CanvasSelectorPage from './pages/CanvasSelectorPage'
import StudioPage from './pages/StudioPage'
import ResultPage from './pages/ResultPage'
import ChallengesPage from './pages/ChallengesPage'
import GalleryPage from './pages/GalleryPage'

export default function App() {
  return (
    <StudioProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/canvas" element={<CanvasSelectorPage />} />
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/result" element={<ResultPage />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </StudioProvider>
  )
}
