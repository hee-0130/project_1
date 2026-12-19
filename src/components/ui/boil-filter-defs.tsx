export function BoilFilterDefs() {
  return (
    <svg
      width="0"
      height="0"
      className="absolute pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <filter
          id="rough-line-fixed"
          x="-5%"
          y="-5%"
          width="110%"
          height="110%"
        >
          <feTurbulence
            type="turbulence"
            baseFrequency="0.035"
            numOctaves="2"
            seed={3}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.8"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
