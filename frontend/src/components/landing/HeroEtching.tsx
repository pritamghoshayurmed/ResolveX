import { useId } from "react"

/**
 * Bespoke copperplate-style etching illustration of a coastal lighthouse
 * (cobalt blue ink) and keeper's cottage on rocky cliffs (charcoal ink).
 */
export function HeroEtching({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "")
  const blueHatch = `blue-hatch-${uid}`
  const blueCross = `blue-cross-${uid}`
  const inkHatch = `ink-hatch-${uid}`
  const inkCross = `ink-cross-${uid}`
  const cliffShade = `cliff-shade-${uid}`

  return (
    <svg
      viewBox="0 0 680 640"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {/* Fine diagonal hatching — Cobalt Blue */}
        <pattern id={blueHatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#2563eb" strokeWidth="0.7" strokeOpacity="0.45" />
        </pattern>
        {/* Dense crosshatch — Cobalt Blue */}
        <pattern id={blueCross} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5L5 0M-1 1L1 -1M4 6L6 4" stroke="#1d4ed8" strokeWidth="0.65" strokeOpacity="0.5" />
          <path d="M0 0L5 5M-1 4L1 6M4 -1L6 1" stroke="#2563eb" strokeWidth="0.55" strokeOpacity="0.35" />
        </pattern>
        {/* Fine diagonal hatching — Charcoal Ink */}
        <pattern id={inkHatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#334155" strokeWidth="0.7" strokeOpacity="0.42" />
        </pattern>
        {/* Dense crosshatch — Charcoal Ink */}
        <pattern id={inkCross} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5L5 0M-1 1L1 -1M4 6L6 4" stroke="#1e293b" strokeWidth="0.65" strokeOpacity="0.48" />
          <path d="M0 0L5 5" stroke="#334155" strokeWidth="0.55" strokeOpacity="0.35" />
        </pattern>
        {/* Vertical cliff stipple/hatch */}
        <pattern id={cliffShade} width="4" height="8" patternUnits="userSpaceOnUse">
          <line x1="1" y1="0" x2="1" y2="8" stroke="#1e293b" strokeWidth="0.6" strokeOpacity="0.35" />
          <line x1="3" y1="2" x2="3" y2="7" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
        </pattern>
      </defs>

      {/* ============================================================
          KEEPER'S COTTAGE (Charcoal Ink — Right of Lighthouse)
         ============================================================ */}
      <g stroke="#1e293b" strokeLinecap="round" strokeLinejoin="round">
        {/* Back gable & roof */}
        <path
          d="M440 318 L492 268 L544 318 L544 405 L440 405 Z"
          fill="#ffffff"
          strokeWidth="1.25"
        />
        {/* Roof pitch shading */}
        <path d="M492 268 L544 318 L636 318 L584 268 Z" fill={`url(#${inkCross})`} strokeWidth="1.25" />
        {/* Roof horizontal slate courses */}
        <path
          d="M500 278 H592 M508 288 H601 M517 298 H612 M526 308 H623"
          strokeWidth="0.75"
          strokeOpacity="0.65"
        />
        {/* Side wall of cottage */}
        <path d="M544 318 L636 318 L636 402 L544 405 Z" fill="#fafaf9" strokeWidth="1.25" />
        <path d="M544 318 L636 318 L636 402 L544 405 Z" fill={`url(#${inkHatch})`} stroke="none" />

        {/* Chimneys */}
        <rect x="466" y="254" width="14" height="36" fill="#ffffff" strokeWidth="1.15" />
        <rect x="464" y="250" width="18" height="4" fill="#ffffff" strokeWidth="1.1" />
        <path d="M466 262 H480 M466 270 H480 M466 278 H480" strokeWidth="0.7" />

        <rect x="576" y="246" width="15" height="30" fill="#ffffff" strokeWidth="1.15" />
        <rect x="574" y="242" width="19" height="4" fill="#ffffff" strokeWidth="1.1" />
        <path d="M576 254 H591 M576 262 H591" strokeWidth="0.7" />

        {/* Front Dormer Window */}
        <path d="M562 292 L578 276 L594 292 V312 H562 Z" fill="#ffffff" strokeWidth="1.1" />
        <rect x="570" y="294" width="16" height="16" fill={`url(#${inkCross})`} strokeWidth="0.95" />
        <path d="M578 294 V310 M570 302 H586" strokeWidth="0.8" />

        {/* Cottage Masonry Lines */}
        <path
          d="M446 332 H478 M512 332 H540 M444 348 H540 M444 366 H480 M514 366 H540 M444 386 H540"
          strokeWidth="0.65"
          strokeOpacity="0.55"
        />
        <path
          d="M552 336 H630 M552 356 H630 M552 376 H630 M552 392 H630"
          strokeWidth="0.65"
          strokeOpacity="0.5"
        />

        {/* Cottage Windows */}
        <rect x="462" y="334" width="22" height="28" fill={`url(#${inkCross})`} strokeWidth="1.05" />
        <path d="M473 334 V362 M462 348 H484" strokeWidth="0.85" />
        <rect x="502" y="334" width="22" height="28" fill={`url(#${inkCross})`} strokeWidth="1.05" />
        <path d="M513 334 V362 M502 348 H524" strokeWidth="0.85" />

        {/* Side Cottage Windows */}
        <rect x="564" y="338" width="20" height="26" fill={`url(#${inkCross})`} strokeWidth="1.05" />
        <path d="M574 338 V364 M564 351 H584" strokeWidth="0.85" />
        <rect x="602" y="338" width="20" height="26" fill={`url(#${inkCross})`} strokeWidth="1.05" />
        <path d="M612 338 V364 M602 351 H622" strokeWidth="0.85" />

        {/* Cottage Door */}
        <rect x="484" y="370" width="20" height="34" fill={`url(#${inkCross})`} strokeWidth="1.05" />
      </g>

      {/* ============================================================
          LIGHTHOUSE TOWER (Cobalt Blue Ink — Focal Element)
         ============================================================ */}
      <g stroke="#2563eb" strokeLinecap="round" strokeLinejoin="round">
        {/* Subtle beacon aura */}
        <circle cx="384" cy="112" r="44" fill="#2563eb" fillOpacity="0.045" stroke="none" />

        {/* Finial / Lightning Rod & Dome */}
        <line x1="384" y1="42" x2="384" y2="62" strokeWidth="1.35" />
        <circle cx="384" cy="59" r="3.2" fill="#2563eb" strokeWidth="1" />
        {/* Lantern Dome */}
        <path
          d="M352 94 C352 72, 368 62, 384 62 C400 62, 416 72, 416 94 Z"
          fill="#eff6ff"
          strokeWidth="1.4"
        />
        <path
          d="M384 62 C398 62, 414 72, 416 94 H384 Z"
          fill={`url(#${blueCross})`}
          stroke="none"
        />
        {/* Dome vertical ribs */}
        <path
          d="M384 62 V94 M368 66 C366 76, 364 85, 364 94 M400 66 C402 76, 404 85, 404 94"
          strokeWidth="0.85"
        />

        {/* Lantern Room Glass Cage */}
        <rect x="355" y="94" width="58" height="36" fill="#ffffff" strokeWidth="1.35" />
        {/* Diagonal glazing bars */}
        <path
          d="M366 94 V130 M378 94 V130 M390 94 V130 M402 94 V130"
          strokeWidth="0.95"
        />
        <path
          d="M355 106 H413 M355 118 H413"
          strokeWidth="0.85"
        />
        {/* Inner lantern lens */}
        <rect x="374" y="101" width="20" height="22" rx="2" fill={`url(#${blueHatch})`} strokeWidth="1" />

        {/* Upper Gallery & Railing */}
        <rect x="342" y="130" width="84" height="7" rx="1.5" fill="#eff6ff" strokeWidth="1.35" />
        {/* Gallery Railing Posts */}
        <path
          d="M344 117 H424 M344 117 V130 M354 117 V130 M364 117 V130 M374 117 V130 M384 117 V130 M394 117 V130 M404 117 V130 M414 117 V130 M424 117 V130"
          strokeWidth="0.95"
        />
        {/* Corbelled Watchroom / Cornice */}
        <path
          d="M346 137 L353 152 H415 L422 137 Z"
          fill={`url(#${blueCross})`}
          strokeWidth="1.3"
        />
        <rect x="351" y="152" width="66" height="14" fill="#ffffff" strokeWidth="1.25" />
        <path d="M358 152 V166 M368 152 V166 M378 152 V166 M388 152 V166 M398 152 V166 M408 152 V166" strokeWidth="0.8" />

        {/* Main Tapered Lighthouse Shaft */}
        <path
          d="M353 166 L337 408 L431 408 L415 166 Z"
          fill="#ffffff"
          strokeWidth="1.5"
        />
        {/* Right-side shadow crosshatching on tower */}
        <path
          d="M394 166 L402 408 L431 408 L415 166 Z"
          fill={`url(#${blueCross})`}
          stroke="none"
        />
        {/* Mid-tone left-edge hatching */}
        <path
          d="M353 166 L346 408 L360 408 L364 166 Z"
          fill={`url(#${blueHatch})`}
          stroke="none"
        />

        {/* Stone Masonry Courses on Tower */}
        <path
          d="M352 184 H416 M351 202 H417 M350 220 H418 M349 238 H419 M348 256 H420 M347 274 H421 M346 292 H422 M345 310 H423 M344 328 H424 M343 346 H425 M341 364 H427 M340 382 H428 M338 398 H430"
          strokeWidth="0.7"
          strokeOpacity="0.65"
        />
        {/* Vertical stone joints (staggered) */}
        <path
          d="M370 166 V184 M395 166 V184 M362 184 V202 M384 184 V202 M406 184 V202 M372 202 V220 M397 202 V220 M360 220 V238 M404 220 V238 M370 238 V256 M395 238 V256 M362 256 V274 M406 256 V274 M372 274 V292 M398 274 V292 M360 292 V310 M406 292 V310 M372 310 V328 M397 310 V328 M358 328 V346 M408 328 V346 M368 346 V364 M398 346 V364"
          strokeWidth="0.6"
          strokeOpacity="0.45"
        />

        {/* Upper Arched Window */}
        <path
          d="M377 206 C377 199, 391 199, 391 206 V226 H377 Z"
          fill={`url(#${blueCross})`}
          strokeWidth="1.2"
        />
        <path d="M384 201 V226 M377 214 H391" strokeWidth="0.8" />

        {/* Lower Arched Window */}
        <path
          d="M376 286 C376 278, 392 278, 392 286 V310 H376 Z"
          fill={`url(#${blueCross})`}
          strokeWidth="1.2"
        />
        <path d="M384 280 V310 M376 296 H392" strokeWidth="0.8" />

        {/* Entrance Portico & Pediment */}
        <path d="M358 366 L384 352 L410 366 Z" fill="#eff6ff" strokeWidth="1.35" />
        <rect x="364" y="366" width="40" height="42" fill="#ffffff" strokeWidth="1.3" />
        <rect x="373" y="373" width="22" height="35" fill={`url(#${blueCross})`} strokeWidth="1.2" />
        <path d="M384 373 V408" strokeWidth="0.85" />
        {/* Portico pilasters */}
        <rect x="364" y="366" width="6" height="42" fill={`url(#${blueHatch})`} strokeWidth="0.95" />
        <rect x="398" y="366" width="6" height="42" fill={`url(#${blueHatch})`} strokeWidth="0.95" />
        {/* Base plinth */}
        <rect x="332" y="408" width="104" height="8" fill="#eff6ff" strokeWidth="1.35" />
      </g>

      {/* ============================================================
          WOODEN FENCE & WINDING PATH (Charcoal Ink)
         ============================================================ */}
      <g stroke="#1e293b" strokeLinecap="round" strokeLinejoin="round">
        {/* Left fence posts & rails */}
        <path
          d="M206 420 L330 416 M206 428 L330 424"
          strokeWidth="1.1"
        />
        <path
          d="M212 414 V436 M232 414 V435 M252 413 V434 M272 412 V434 M292 412 V433 M312 411 V432"
          strokeWidth="1.3"
        />
        {/* Right fence posts */}
        <path
          d="M438 416 L516 420 M438 424 L516 428"
          strokeWidth="1.1"
        />
        <path
          d="M446 411 V432 M466 412 V433 M486 413 V434 M506 414 V436"
          strokeWidth="1.3"
        />
      </g>

      {/* ============================================================
          RUGGED COASTAL CLIFFS & ROCK FORMATIONS (Charcoal Ink)
         ============================================================ */}
      <g stroke="#1e293b" strokeLinecap="round" strokeLinejoin="round">
        {/* Cliff plateau & main rock silhouette */}
        <path
          d="M66 640 C78 585, 95 540, 128 502 C150 476, 178 450, 206 436 L332 416 L436 416 L544 405 L680 402 L680 640 Z"
          fill="#fafaf9"
          strokeWidth="1.45"
        />

        {/* Faceted Cliff Rock Planes with Hatching */}
        {/* Leftmost cliff face */}
        <path
          d="M110 530 L145 505 L168 545 L140 610 L88 640 L72 640 Z"
          fill={`url(#${inkCross})`}
          strokeWidth="1.1"
        />
        {/* Mid-left crag */}
        <path
          d="M168 482 L212 460 L236 520 L218 590 L165 620 L145 555 Z"
          fill={`url(#${cliffShade})`}
          strokeWidth="1.1"
        />
        {/* Center cliff buttress */}
        <path
          d="M236 456 L296 440 L318 515 L286 595 L234 624 L218 548 Z"
          fill={`url(#${inkHatch})`}
          strokeWidth="1.15"
        />
        {/* Deep shadow cleft */}
        <path
          d="M296 440 L345 436 L362 520 L336 602 L286 595 L318 515 Z"
          fill={`url(#${inkCross})`}
          strokeWidth="1.15"
        />
        {/* Right-center rock face */}
        <path
          d="M362 440 L428 438 L442 525 L410 612 L348 618 L362 520 Z"
          fill={`url(#${cliffShade})`}
          strokeWidth="1.1"
        />
        {/* Winding Stone Steps / Path on Right */}
        <path
          d="M484 422 C505 445, 535 468, 564 495 C596 525, 610 562, 590 610 L535 640 L470 640 C495 595, 520 558, 510 515 C500 475, 474 446, 452 426 Z"
          fill="#ffffff"
          strokeWidth="1.15"
        />
        {/* Stone step treads */}
        <path
          d="M466 442 Q486 438 498 446 M478 462 Q500 458 514 466 M492 484 Q518 478 534 488 M504 508 Q536 502 554 514 M510 536 Q546 530 568 542 M506 566 Q548 560 572 574 M496 598 Q540 590 564 606"
          strokeWidth="0.9"
          strokeOpacity="0.7"
        />
        {/* Far-right cliff bank */}
        <path
          d="M578 430 L680 426 L680 640 L590 640 C618 580, 616 520, 578 475 Z"
          fill={`url(#${inkCross})`}
          strokeWidth="1.1"
        />

        {/* Crisp Rock Strata & Fracture Lines */}
        <path
          d="M128 502 L152 490 M184 468 L206 492 M195 524 L224 512 M254 475 L286 468 M262 518 L302 512 M248 565 L282 558 M322 465 L350 474 M328 512 L355 504 M382 478 L422 470 M390 535 L430 528 M374 585 L418 576 M438 495 L468 486 M426 555 L464 548"
          strokeWidth="0.95"
          strokeOpacity="0.75"
        />

        {/* Grass / Scrub tufts along cliff top */}
        <path
          d="M214 436 l-3 -7 m3 7 l2 -8 m-2 8 l6 -5 M282 426 l-2 -6 m2 6 l3 -7 M348 422 l-3 -6 m3 6 l2 -7 M462 422 l-2 -7 m2 7 l4 -6 M532 412 l-3 -6 m3 6 l3 -7"
          strokeWidth="0.85"
          strokeOpacity="0.7"
        />
      </g>

      {/* ============================================================
          OCEAN WAVES & FOAM AT BASE (Charcoal Ink)
         ============================================================ */}
      <g stroke="#1e293b" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M22 632 C42 622, 68 626, 92 634 C118 642, 146 630, 174 636"
          strokeWidth="1.1"
          strokeOpacity="0.7"
        />
        <path
          d="M42 616 C56 608, 72 612, 84 620 M122 624 C138 616, 156 620, 168 628 M200 632 C218 624, 240 628, 258 636"
          strokeWidth="0.9"
          strokeOpacity="0.55"
        />
        {/* Spray dots */}
        <circle cx="64" cy="604" r="1" fill="#334155" stroke="none" />
        <circle cx="76" cy="598" r="0.8" fill="#334155" stroke="none" />
        <circle cx="96" cy="612" r="1.1" fill="#334155" stroke="none" />
        <circle cx="112" cy="605" r="0.9" fill="#334155" stroke="none" />
      </g>
    </svg>
  )
}
