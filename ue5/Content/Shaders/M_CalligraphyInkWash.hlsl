// Custom HLSL Calligraphy Ink-Wash UI Shader Node for Unreal Engine 5 UMG / CommonUI Material Domain (User Interface)
// Inputs: UV (float2), Time (float), FocusGlow (float 0..1), InkSpread (float 0..1), InkColor (float3), EmberAccent (float3)
// Returns: float4 (RGB Emissive + Ink Brush Alpha)

float2 p = UV * 2.0 - 1.0;
float r = length(p);
float angle = atan2(p.y, p.x);

// Multi-octave organic ink bleed & sumi-e brush edge turbulence
float brushNoise = sin(angle * 7.0 + Time * 1.4) * 0.045
                 + cos(angle * 13.0 - Time * 2.1) * 0.025
                 + sin(p.x * 18.0 + p.y * 14.0 + Time * 0.9) * 0.02;

float radiusMask = smoothstep(InkSpread, InkSpread - 0.14, r + brushNoise);
float mistRing = exp(-pow((r - InkSpread * 0.88 + brushNoise) * 14.0, 2.0)) * FocusGlow;

float3 finalColor = lerp(InkColor, EmberAccent, saturate(mistRing * 1.35));
float finalAlpha = saturate(radiusMask * 0.88 + mistRing * 0.65);

return float4(finalColor, finalAlpha);
