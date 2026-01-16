import Header from "../components/Header";
import SideNav from "../components/SideNav";
import GameContainer from "../components/game-page-components/GameContainer";
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

const Game = () => {
  const { matchId } = useParams();
  const [stompClient, setStompClient] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [gameData, setGameData] = useState(null);
  const [playerColor, setPlayerColor] = useState(null);

  // Fetch game data and initialize WebSocket
  useEffect(() => {
    if (!matchId) {
      setError("No match ID provided");
      return;
    }

    // Reset state for new match
    setIsConnected(false);
    setGameData(null);
    setStompClient(null);

    let client = null;

    const fetchDataAndConnect = async () => {
      try {
        const response = await fetch(`http://localhost:8080/game/${matchId}`, {
          method: 'GET',
          credentials: 'include'
        });

        if (!response.ok) throw new Error('Failed to fetch game data');
        const data = await response.json();

        console.log("Game data loaded:", data);
        setPlayerColor(data.playerColor);
        setGameData(data);

        // Now initialize WebSocket with the correct playerColor
        const socket = new SockJS('http://localhost:8080/ws');
        client = new Client({
          webSocketFactory: () => socket,
          reconnectDelay: 5000,
          heartbeatIncoming: 4000,
          heartbeatOutgoing: 4000,
          debug: (str) => console.log('STOMP: ' + str),

          onConnect: (frame) => {
            console.log("Connected to WebSocket:", frame);
            setIsConnected(true);
            setError(null);

            // Subscribe to game updates - This handles FEN and time updates from join/other general events
            client.subscribe(`/topic/game/${matchId}`, (message) => {
              console.log("Game update received:", message.body);
              const update = JSON.parse(message.body);
              setGameData(prev => ({ ...prev, ...update }));
            });

            // Subscriptions for moves and status are handled in GameContainer to avoid redundancy and race conditions

            // Notify server that player has joined with the CORRECT color
            client.publish({
              destination: `/app/game/${matchId}/join`,
              body: JSON.stringify({
                type: 'PLAYER_JOINED',
                playerColor: data.playerColor,
                timestamp: new Date().toISOString()
              })
            });
          },

          onStompError: (frame) => {
            console.error("STOMP error:", frame);
            setError(`Connection error: ${frame.headers?.message || 'Unknown error'}`);
            setIsConnected(false);
          },

          onWebSocketError: (error) => {
            console.error("WebSocket error:", error);
            setError("Failed to connect to game server");
            setIsConnected(false);
          },

          onDisconnect: () => {
            console.log("Disconnected from WebSocket");
            setIsConnected(false);
          }
        });

        client.activate();
        setStompClient(client);
      } catch (err) {
        console.error('Error in game initialization:', err);
        setError("Failed to load game details");
      }
    };

    fetchDataAndConnect();

    return () => {
      if (client) {
        client.deactivate();
      }
    };
  }, [matchId]);

  if (error) {
    return (
      <div className="app-container">
        <SideNav />
        <div className="main-container">
          <Header />
          <div className="error-container">
            <h2>Error</h2>
            <p>{error}</p>
            <button onClick={() => window.location.href = '/'}>Return to Home</button>
          </div>
        </div>
      </div>
    );
  }

  if (!gameData || !isConnected) {
    return (
      <div className="app-container">
        <SideNav />
        <div className="main-container">
          <Header />
          <div className="loading-container">
            <div className="spinner"></div>
            <p>Loading game...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <SideNav />
      <div className="main-container">
        <Header />
        <GameContainer
          matchId={matchId}
          stompClient={stompClient}
          isConnected={isConnected}
          playerColor={playerColor}
          initialGameData={gameData}
        />
      </div>
    </div>
  );
};

export default Game;