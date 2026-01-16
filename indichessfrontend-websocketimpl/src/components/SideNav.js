import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import "./component-styles/SideNav.css";
import { FaChessPawn, FaSun, FaCog, FaBars, FaSignOutAlt } from 'react-icons/fa';  // Icons for the menu items

const SideNav = () => {
  const [lightMode, setLightMode] = useState(false);  // To toggle between light and dark UI
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await axios.post('http://localhost:8080/logout', {}, { withCredentials: true });
    } catch (error) {
      console.error("Logout failed", error);
    } finally {
      navigate('/');
    }
  };

  const handleToggleLightMode = () => {
    setLightMode(!lightMode);
  };

  return (
    <div className={`side-nav ${lightMode ? 'light-mode' : ''}`}>
      <div className="logo">
        <h2>Chess.com</h2>
        <FaChessPawn size={40} />
      </div>

      <div className="menu">
        <button className="menu-item">
          <FaChessPawn size={20} />
          Play
        </button>
      </div>

      <div className="settings">
        <button className="settings-item" onClick={handleToggleLightMode}>
          <FaSun size={20} />
          Light UI
        </button>
        <button className="settings-item">
          <FaBars size={20} />
          Collapse
        </button>
        <button className="settings-item">
          <FaCog size={20} />
          Settings
        </button>
        <button className="settings-item">
          <FaBars size={20} />
          Support
        </button>
        <button className="settings-item" onClick={handleLogout}>
          <FaSignOutAlt size={20} />
          Logout
        </button>
      </div>
    </div>
  );
};

export default SideNav;
