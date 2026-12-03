import Toybox.Lang;

/* 
 * 448 x 486 RECTANGLE FONT GROUP A
 * DEVICES:
 * - Venu X1
 */

function getLayout() as Array {
	return [
		62, 148, 304, 424, // [0-3] lines
		0,                 // [4]   stepGoalProgressOffsetX
		6,                 // [5]   stepGoalProgressHeight
		14,                // [6]   centerOffsetX
		31,                // [7]   clockY
		0,                 // [8]   clockOffsetX
		105,               // [9]   topRowY
		186,               // [10]  middleRowLabelY
		248,               // [11]  middleRowValueY
		184,               // [12]  heartRateIconY
		172,               // [13]  heartRateIconHRZY
		28,                // [14]  heartRateIconWidth
		40,                // [15]  heartRateIconHRZWidth
		2,                 // [16]  heartRateIconXOffset
		3,                 // [17]  heartRateIconHRZXOffset
		244,               // [18]  heartRateTextY
		338,               // [19]  bottomRowUpperTextY
		390,               // [20]  bottomRowLowerTextY
		24,                // [21]  bottomRowIconX
		342,               // [22]  bottomRowIconY
		455,               // [23]  batteryY
		0,                 // [24]  batteryX
		74,                // [25]  batteryWidth
		32,                // [26]  batteryHeight
		1,                 // [27]  timeFont                 Gfx.FONT_TINY
		2,                 // [28]  topRowFont               Gfx.FONT_SMALL
		1,                 // [29]  heartRateFont            Gfx.FONT_TINY
		0,                 // [30]  middleRowLabelFont       Gfx.FONT_XTINY
		2,                 // [31]  middleRowValueFontShrunk Gfx.FONT_SMALL
		4,                 // [32]  middleRowValueFont       Gfx.FONT_LARGE
		3,                 // [33]  bottomRowFont            Gfx.FONT_MEDIUM
		0,                 // [34]  batteryFont              Gfx.FONT_XTINY
		false              // [35]  eightColourPalette
	];
}
