import React, { useState, useEffect, useRef } from 'react';

interface TypewriterProps {
  text: string;
  speed?: number;
  onComplete?: () => void;
  isActive: boolean;
}

const Typewriter: React.FC<TypewriterProps> = ({ text, speed = 30, onComplete, isActive }) => {
  const [displayedText, setDisplayedText] = useState('');
  const indexRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    // Reset when text changes
    setDisplayedText('');
    indexRef.current = 0;
    if (timerRef.current) window.clearInterval(timerRef.current);

    if (!isActive) {
        setDisplayedText(text); // If not active (e.g. fast forward or completed), show full
        return;
    }

    timerRef.current = window.setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayedText((prev) => prev + text.charAt(indexRef.current));
        indexRef.current++;
      } else {
        if (timerRef.current) window.clearInterval(timerRef.current);
        if (onComplete) onComplete();
      }
    }, speed);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [text, speed, isActive, onComplete]);

  return <span className="whitespace-pre-wrap">{displayedText}</span>;
};

export default Typewriter;