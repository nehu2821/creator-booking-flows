import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import '@fontsource-variable/figtree';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/urbanist';
import './styles.css';
import { StoreProvider } from './store';
import Landing from './pages/Landing';
import { CreatePassword, EnterPassword, ResetPassword, ResetSent, SignInEmail, SignInPhone, VerifyOtp } from './pages/Auth';
import Profile from './pages/Profile';
import Website from './pages/Website';
import Bookings from './pages/Bookings';
import Availability from './pages/Availability';
import Home from './pages/Home';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignInEmail />} />
          <Route path="/signin/phone" element={<SignInPhone />} />
          <Route path="/signin/password" element={<EnterPassword />} />
          <Route path="/signin/create-password" element={<CreatePassword />} />
          <Route path="/signin/verify" element={<VerifyOtp />} />
          <Route path="/signin/reset" element={<ResetPassword />} />
          <Route path="/signin/reset-sent" element={<ResetSent />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/website" element={<Website />} />
          <Route path="/home" element={<Home />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/bookings/availability" element={<Availability />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  </React.StrictMode>,
);
