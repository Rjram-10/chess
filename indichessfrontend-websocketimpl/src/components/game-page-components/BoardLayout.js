import React from "react";
import Player from "./Player";
import Board from "./Board";
import "../component-styles/BoardLayout.css";

const BoardLayout = ({
  addMove,
  sendMove,
  opponentMove, // New prop
  playerColor,
  isMyTurn,
  isConnected,
  matchId,
  whiteTime,
  blackTime,
  whitePlayer,
  blackPlayer,
  activeColor,
  initialGameData
}) => {

  const topTime = playerColor === 'white' ? blackTime : whiteTime;
  const bottomTime = playerColor === 'white' ? whiteTime : blackTime;

  const topPlayer = playerColor === 'white' ? blackPlayer : whitePlayer;
  const bottomPlayer = playerColor === 'white' ? whitePlayer : blackPlayer;

  return (
    <div className="board-layout-main">
      <Player
        isOpponent={true}
        playerColor={playerColor === 'white' ? 'black' : 'white'}
        matchId={matchId}
        time={topTime}
        username={topPlayer?.username || (playerColor === 'white' ? 'Black' : 'White')}
        rating={topPlayer?.rating || '????'}
      />
      <Board
        addMove={addMove}
        sendMove={sendMove}
        opponentMove={opponentMove} // Pass to Board
        playerColor={playerColor}
        isMyTurn={isMyTurn}
        isConnected={isConnected}
        matchId={matchId}
        activeColor={activeColor}
        initialGameData={initialGameData}
      />
      <Player
        isOpponent={false}
        playerColor={playerColor}
        matchId={matchId}
        time={bottomTime}
        username={bottomPlayer?.username || (playerColor === 'white' ? 'White' : 'Black')}
        rating={bottomPlayer?.rating || '????'}
      />
    </div>
  );
};

export default BoardLayout;