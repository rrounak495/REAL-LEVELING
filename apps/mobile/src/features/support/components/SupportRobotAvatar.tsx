import React from 'react';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Rect,
  Path,
} from 'react-native-svg';

interface SupportRobotAvatarProps {
  size?: number;
}

export function SupportRobotAvatar({ size = 44 }: SupportRobotAvatarProps) {
  return (
    <Svg height={size} viewBox="0 0 100 100" width={size}>
      <Defs>
        <SvgLinearGradient id="robotBg" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#2E1065" />
          <Stop offset="50%" stopColor="#1E1B4B" />
          <Stop offset="100%" stopColor="#0F0C22" />
        </SvgLinearGradient>
        <SvgLinearGradient id="botHeadGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#DDD6FE" />
        </SvgLinearGradient>
        <SvgLinearGradient id="headsetGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#C084FC" />
          <Stop offset="50%" stopColor="#8B5CF6" />
          <Stop offset="100%" stopColor="#6D28D9" />
        </SvgLinearGradient>
        <SvgLinearGradient id="screenGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#1E1B4B" />
          <Stop offset="100%" stopColor="#0B091A" />
        </SvgLinearGradient>
      </Defs>

      {/* Outer Glow / Border Ring */}
      <Circle cx="50" cy="50" fill="url(#robotBg)" r="47" stroke="#8B5CF6" strokeWidth="2" />

      {/* Headset Arc Band */}
      <Path
        d="M24 50 C24 23 76 23 76 50"
        fill="none"
        stroke="url(#headsetGrad)"
        strokeLinecap="round"
        strokeWidth="5.5"
      />

      {/* Robot Antenna Light */}
      <Circle cx="50" cy="20" fill="#E879F9" r="3.5" />
      <Path d="M50 23 L50 31" stroke="#A855F7" strokeLinecap="round" strokeWidth="2.5" />

      {/* Robot Head Body */}
      <Rect
        fill="url(#botHeadGrad)"
        height="38"
        rx="14"
        stroke="#C084FC"
        strokeWidth="1.5"
        width="46"
        x="27"
        y="31"
      />

      {/* Robot Visor / Screen */}
      <Rect
        fill="url(#screenGrad)"
        height="23"
        rx="7"
        stroke="#8B5CF6"
        strokeWidth="1"
        width="34"
        x="33"
        y="37"
      />

      {/* Glowing Eyes */}
      <Circle cx="43" cy="47" fill="#38BDF8" r="3.5" />
      <Circle cx="44" cy="46" fill="#FFFFFF" r="1.2" />

      <Circle cx="57" cy="47" fill="#38BDF8" r="3.5" />
      <Circle cx="58" cy="46" fill="#FFFFFF" r="1.2" />

      {/* Friendly Smile */}
      <Path
        d="M46 53 Q50 56.5 54 53"
        fill="none"
        stroke="#38BDF8"
        strokeLinecap="round"
        strokeWidth="1.5"
      />

      {/* Left Earcup */}
      <Rect
        fill="url(#headsetGrad)"
        height="19"
        rx="4.5"
        stroke="#DDD6FE"
        strokeWidth="0.8"
        width="9"
        x="18"
        y="41"
      />

      {/* Right Earcup */}
      <Rect
        fill="url(#headsetGrad)"
        height="19"
        rx="4.5"
        stroke="#DDD6FE"
        strokeWidth="0.8"
        width="9"
        x="73"
        y="41"
      />

      {/* Microphone Boom */}
      <Path
        d="M74 54 Q68 67 56 67"
        fill="none"
        stroke="#8B5CF6"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <Circle cx="55" cy="67" fill="#C084FC" r="2.5" />
    </Svg>
  );
}
