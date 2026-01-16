import React, { useState, useEffect, useRef } from "react";
import BoardLayout from "./BoardLayout";
import GamePlayControlContainer from "./GamePlayControlContainer";

const GameContainer = ({ matchId, stompClient, isConnected, playerColor, initialGameData }) => {
  const [moves, setMoves] = useState([]);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [gameStatus, setGameStatus] = useState("Initializing...");
  const [opponentMove, setOpponentMove] = useState(null); // To trigger board updates

  // Sync state with initialGameData when it arrives
  useEffect(() => {
    if (initialGameData) {
      console.log("🔄 SYNC: initialGameData received:", {
        matchId: initialGameData.matchId,
        playerColor: playerColor,
        isMyTurn: initialGameData.isMyTurn,
        whiteTime: initialGameData.whiteTimeRemaining,
        blackTime: initialGameData.blackTimeRemaining
      });
      setIsMyTurn(initialGameData.isMyTurn);
      setGameStatus(initialGameData.isMyTurn ? "Your turn!" : "Waiting for opponent move...");
      if (initialGameData.whiteTimeRemaining != null) setWhiteTime(initialGameData.whiteTimeRemaining);
      if (initialGameData.blackTimeRemaining != null) setBlackTime(initialGameData.blackTimeRemaining);

      const currentActive = (initialGameData.fen || "").split(' ')[1] === 'b' ? 'black' : 'white';
      setActiveColor(currentActive);
    }
  }, [initialGameData]);

  // Timer State
  const [whiteTime, setWhiteTime] = useState(initialGameData?.whiteTimeRemaining || 600000);
  const [blackTime, setBlackTime] = useState(initialGameData?.blackTimeRemaining || 600000);
  const [activeColor, setActiveColor] = useState(() => {
    if (initialGameData?.fen) {
      return initialGameData.fen.split(' ')[1] === 'w' ? 'white' : 'black';
    }
    return 'white';
  });

  const moveSubscriptionRef = useRef(null);

  // Timer Countdown Effect
  useEffect(() => {
    let interval = null;
    if (gameStatus.includes("Game Over") || gameStatus.includes("Wins")) return;

    interval = setInterval(() => {
      if (activeColor === 'white') {
        setWhiteTime(t => Math.max(0, t - 1000));
      } else {
        setBlackTime(t => Math.max(0, t - 1000));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeColor, gameStatus]);

  const formatTime = (ms) => {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Listen for WebSocket messages
  useEffect(() => {
    // Only subscribe if we have a client AND it's actually connected
    if (!stompClient || !isConnected || !stompClient.connected || !playerColor) {
      console.log("Waiting for STOMP connection and player color...", {
        hasClient: !!stompClient,
        isConnected,
        isActuallyConnected: stompClient?.connected,
        playerColor
      });
      return;
    }

    console.log("STOMP connected, setting up subscriptions");

    moveSubscriptionRef.current = stompClient.subscribe(`/topic/moves/${matchId}`, (message) => {
      try {
        const moveData = JSON.parse(message.body);
        console.log("📩 WebSocket: Received /topic/moves broadcast:", moveData);
        console.log("👤 Context: current playerColor is:", playerColor);

        // Update Timers
        if (moveData.whiteTimeRemaining != null) setWhiteTime(moveData.whiteTimeRemaining);
        if (moveData.blackTimeRemaining != null) setBlackTime(moveData.blackTimeRemaining);

        // Update Turn Color
        const nextIsWhiteTurn = moveData.whiteTurn !== undefined ? moveData.whiteTurn : moveData.isWhiteTurn;
        setActiveColor(nextIsWhiteTurn ? 'white' : 'black');

        if (moveData.winner) {
          const winnerMsg = `Game Over: ${moveData.winner.toUpperCase()} Wins!`;
          setGameStatus(winnerMsg);
          setIsMyTurn(false);
          setOpponentMove(moveData);
          alert(winnerMsg);
          if (moveData.move) addMove(moveData.move);
          return;
        }

        const nextIsMyTurn = (nextIsWhiteTurn && playerColor === 'white') || (!nextIsWhiteTurn && playerColor === 'black');

        console.log("🎯 Synchronization Logic:", {
          nextIsWhiteTurn,
          playerColor,
          nextIsMyTurn,
          moveColor: moveData.playerColor
        });

        if (playerColor !== 'white' && playerColor !== 'black') {
          console.warn("⚠️ playerColor is not established! Move might be ignored or turn logic might fail.", { playerColor });
        }

        setIsMyTurn(nextIsMyTurn);
        setGameStatus(nextIsMyTurn ? "Your turn!" : "Waiting for opponent move...");

        // If it was the opponent's move, we need to update the board
        if (moveData.playerColor.toLowerCase() !== playerColor.toLowerCase()) {
          console.log("⚡ Received opponent's move, setting opponentMove state to trigger board update");
          setOpponentMove(moveData);
        } else {
          console.log("👤 Received own move echo");
        }

        // Add move to history if provided
        if (moveData.move || moveData.moveNotation) {
          // Normalize move object if it's just notation
          const moveObj = moveData.move || {
            moveTo: moveData.toRow !== undefined ? `${moveData.toCol}${moveData.toRow}` : moveData.moveNotation, // Simplified
            piece: moveData.piece,
            fen: moveData.fenAfter
          };
          addMove(moveObj);
        }
      } catch (error) {
        console.error("Error parsing move data:", error);
      }
    });


    return () => {
      if (moveSubscriptionRef.current) {
        moveSubscriptionRef.current.unsubscribe();
      }
    };
  }, [stompClient, isConnected, matchId, playerColor]);

  const addMove = (move) => {
    // Your existing move adding logic
    if (move.piece !== move.piece.toLowerCase()) {
      // White's move
      const newMove = {
        move: move,
        moveToWhite: move.moveTo,
        fen: move.fen,
        tc: `White's Turn: ${move.tc || ''}`,
        tr: move.tr || ''
      };
      setMoves((moves) => [...moves, newMove]);
    } else {
      // Black's move - update last move
      setMoves((prevMoves) => {
        if (prevMoves.length === 0) return prevMoves;

        const newMoves = [...prevMoves];
        const lastMove = {
          ...newMoves[newMoves.length - 1],
          moveToBlack: move.moveTo,
          tc: `Black's Turn: ${move.tc || ''}`,
          tr: move.tr || '',
          fen: move.fen
        };
        newMoves[newMoves.length - 1] = lastMove;
        return newMoves;
      });
    }
  };

  // Function to send move to server
  const sendMove = (moveData) => {
    if (!stompClient || !isConnected) {
      alert("Not connected to server!");
      return false;
    }

    if (!isMyTurn) {
      alert("It's not your turn!");
      return false;
    }

    console.log("Sending move to server:", moveData);

    // Send move via WebSocket
    stompClient.publish({
      destination: `/app/game/${matchId}/move`,
      body: JSON.stringify({
        ...moveData,
        playerColor: playerColor,
        timestamp: new Date().toISOString(),
        matchId: matchId
      })
    });

    setIsMyTurn(false);
    setGameStatus("Waiting for opponent...");
    // Switch active color immediately for local timer
    setActiveColor(playerColor === 'white' ? 'black' : 'white');
    return true;
  };

  // Function to handle game actions
  const handleGameAction = (action, data = {}) => {
    if (!stompClient || !isConnected) {
      alert("Not connected to server!");
      return;
    }

    console.log(`Sending ${action} action:`, data);

    stompClient.publish({
      destination: `/app/game/${matchId}/${action}`,
      body: JSON.stringify({
        ...data,
        playerColor: playerColor,
        timestamp: new Date().toISOString(),
        matchId: matchId
      })
    });
  };

  return (
    <div className="game-container">
      {/* Game status bar */}
      <div className="game-status-bar">
        <div className="status-info">
          <span className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
            {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
          </span>
          <span className="player-info">Playing as: <strong>{playerColor}</strong></span>
          <span className="turn-info">{gameStatus}</span>
          <span className="turn-indicator">{isMyTurn ? '✓ Your turn' : '⏳ Opponent\'s turn'}</span>
        </div>
        <div className="game-actions">
          <button
            className="btn-action btn-resign"
            onClick={() => {
              if (window.confirm("Are you sure you want to resign?")) {
                handleGameAction('resign');
              }
            }}
          >
            Resign
          </button>
          <button
            className="btn-action btn-draw"
            onClick={() => handleGameAction('draw')}
          >
            Offer Draw
          </button>
        </div>
      </div>

      <BoardLayout
        addMove={addMove}
        sendMove={sendMove}
        opponentMove={opponentMove}
        playerColor={playerColor}
        isMyTurn={isMyTurn}
        matchId={matchId}
        isConnected={isConnected}
        whiteTime={formatTime(whiteTime)}
        blackTime={formatTime(blackTime)}
        whitePlayer={initialGameData?.player1}
        blackPlayer={initialGameData?.player2}
        activeColor={activeColor}
        initialGameData={initialGameData}
      />
      <GamePlayControlContainer
        moves={moves}
        matchId={matchId}
        stompClient={stompClient}
        isConnected={isConnected}
        playerColor={playerColor}
      />
    </div>
  );
};

export default GameContainer;