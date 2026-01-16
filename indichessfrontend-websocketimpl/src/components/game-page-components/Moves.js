import React, { useEffect } from "react";

const Moves = ({ moves }) => {

  // Move submission is now handled via WebSockets in GameContainer/Board

  return (
    <div className="moves">
      <h2>Moves</h2>
      <ul>
        {moves.map((move, index) => (
          <li key={index}>
            {index + 1} {move.moveToWhite} {move.moveToBlack}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Moves;
