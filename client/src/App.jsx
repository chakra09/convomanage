import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { bindAuthHandlers, refreshToken } from './api/client';
import { connectSocket } from './api/socket';
import { loggedOut, pushNotification, addToast } from './store';
import { useAuth } from './hooks';
import Navbar from './components/Navbar';
import Toasts from './components/Toasts';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import { Login, Register, ForgotPassword, ResetPassword, VerifyEmail } from './pages/Auth';
import ConferenceDetails from './pages/ConferenceDetails';
import LiveRoom from './pages/LiveRoom';
import AttendeeDashboard from './pages/AttendeeDashboard';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import VerifyCertificate from './pages/VerifyCertificate';
import OrganizerDashboard from './pages/organizer/OrganizerDashboard';
import ConferenceForm from './pages/organizer/ConferenceForm';
import ManageConference from './pages/organizer/ManageConference';
import SpeakerDashboard from './pages/speaker/SpeakerDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';

const NotFound = () => <div className="py-24 text-center"><h1 className="text-3xl font-bold">Page not found</h1><p className="mt-2 text-gray-500">The page you are looking for does not exist.</p></div>;

export default function App() {
  const dispatch = useDispatch();
  const { startSession } = useAuth();
  const location = useLocation();
  const bare = /^\/(sessions\/[^/]+\/live|login|register)/.test(location.pathname);

  useEffect(() => {
    bindAuthHandlers({
      tokenChanged: (token) => {
        const socket = connectSocket(token);
        if (socket) socket.on('notification', (n) => { dispatch(pushNotification(n)); dispatch(addToast(n.message, 'info')); });
      },
      loggedOut: () => dispatch(loggedOut()),
    });
    refreshToken().then(startSession).catch(() => dispatch(loggedOut()));
  }, [dispatch, startSession]);

  const P = (el, roles) => <ProtectedRoute roles={roles}>{el}</ProtectedRoute>;
  return (
    <div className="flex min-h-screen flex-col">
      {!bare && <Navbar />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />
          <Route path="/verify/:no" element={<VerifyCertificate />} />
          <Route path="/conferences/:id" element={<ConferenceDetails />} />
          <Route path="/sessions/:id/live" element={P(<LiveRoom />)} />
          <Route path="/dashboard" element={P(<AttendeeDashboard />)} />
          <Route path="/notifications" element={P(<Notifications />)} />
          <Route path="/profile" element={P(<Profile />)} />
          <Route path="/organizer" element={P(<OrganizerDashboard />, ['organizer', 'admin'])} />
          <Route path="/organizer/new" element={P(<ConferenceForm />, ['organizer', 'admin'])} />
          <Route path="/organizer/conferences/:id/edit" element={P(<ConferenceForm />, ['organizer', 'admin'])} />
          <Route path="/organizer/conferences/:id" element={P(<ManageConference />, ['organizer', 'admin'])} />
          <Route path="/speaker" element={P(<SpeakerDashboard />)} />
          <Route path="/admin" element={P(<AdminDashboard />, ['admin'])} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!bare && <footer className="border-t bg-white py-6 text-center text-xs text-gray-500">ConvoManage · Streamlining online conference management with efficiency and ease</footer>}
      <Toasts />
    </div>
  );
}
