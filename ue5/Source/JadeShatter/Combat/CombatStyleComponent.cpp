#include "CombatStyleComponent.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "TimerManager.h"

UCombatStyleComponent::UCombatStyleComponent()
{
    PrimaryComponentTick.bCanEverTick = true;
}

void UCombatStyleComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
    Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

    if (StylePoints > 0.0f)
    {
        StylePoints = FMath::Max(0.0f, StylePoints - StyleDecayPerSecond * DeltaTime);
        RecalculateRank();
    }

    if (bIsDomainAwakened)
    {
        DomainGauge = FMath::Max(0.0f, DomainGauge - 12.0f * DeltaTime);
        if (DomainGauge <= 0.0f)
        {
            bIsDomainAwakened = false;
            OnDomainAwakeningToggled.Broadcast(false);
        }
    }
}

void UCombatStyleComponent::SwitchWeapon(ESpiritWeaponType NextWeapon)
{
    if (ActiveWeapon == NextWeapon) return;
    ActiveWeapon = NextWeapon;
    RegisterCombatAction(TEXT("WeaponSwitch"), 6.0f);
    OnWeaponSwitched.Broadcast(ActiveWeapon);
}

void UCombatStyleComponent::RegisterCombatAction(FName ActionId, float BaseStyleGain, bool bIsAerial, bool bIsParry)
{
    if (ActionId == LastActionId)
    {
        ConsecutiveSameActionCount++;
    }
    else
    {
        LastActionId = ActionId;
        ConsecutiveSameActionCount = 0;
    }

    // Penalize spamming the exact same move, reward DMC5-style variety
    const float VarietyFactor = FMath::Max(0.15f, 1.0f - ConsecutiveSameActionCount * 0.30f);
    const float AerialBonus = bIsAerial ? 1.35f : 1.0f;
    const float ParryBonus = bIsParry ? 2.10f : 1.0f;

    const float FinalGain = BaseStyleGain * VarietyFactor * AerialBonus * ParryBonus;
    StylePoints = FMath::Clamp(StylePoints + FinalGain, 0.0f, 700.0f);
    DomainGauge = FMath::Clamp(DomainGauge + FinalGain * 0.45f, 0.0f, 100.0f);

    RecalculateRank();
}

void UCombatStyleComponent::ApplyStylePenaltyOnHit()
{
    StylePoints = FMath::Max(0.0f, StylePoints - 120.0f);
    RecalculateRank();
}

void UCombatStyleComponent::TriggerHitstop(float DurationSeconds)
{
    UWorld* World = GetWorld();
    if (!World) return;

    UGameplayStatics::SetGlobalTimeDilation(World, 0.05f);
    FTimerHandle Handle;
    World->GetTimerManager().SetTimer(Handle, this, &UCombatStyleComponent::ResetTimeDilation, DurationSeconds * 0.05f, false);
}

void UCombatStyleComponent::TriggerPerfectDodgeTimeDilation(float DurationSeconds, float Dilation)
{
    UWorld* World = GetWorld();
    if (!World) return;

    UGameplayStatics::SetGlobalTimeDilation(World, Dilation);
    RegisterCombatAction(TEXT("PerfectDodge"), 24.0f);

    FTimerHandle Handle;
    World->GetTimerManager().SetTimer(Handle, this, &UCombatStyleComponent::ResetTimeDilation, DurationSeconds * Dilation, false);
}

bool UCombatStyleComponent::TryToggleDomainAwakening()
{
    if (!bIsDomainAwakened && DomainGauge < 50.0f)
    {
        return false;
    }
    bIsDomainAwakened = !bIsDomainAwakened;
    OnDomainAwakeningToggled.Broadcast(bIsDomainAwakened);
    return true;
}

float UCombatStyleComponent::GetStyleDamageMultiplier() const
{
    const float RankMult = 1.0f + static_cast<float>(CurrentStyleRank) * 0.14f;
    return bIsDomainAwakened ? RankMult * 1.45f : RankMult;
}

void UCombatStyleComponent::RecalculateRank()
{
    EStyleRank NewRank = EStyleRank::D;
    if (StylePoints >= 580.0f) NewRank = EStyleRank::SSS;
    else if (StylePoints >= 460.0f) NewRank = EStyleRank::SS;
    else if (StylePoints >= 340.0f) NewRank = EStyleRank::S;
    else if (StylePoints >= 230.0f) NewRank = EStyleRank::A;
    else if (StylePoints >= 140.0f) NewRank = EStyleRank::B;
    else if (StylePoints >= 60.0f) NewRank = EStyleRank::C;

    if (NewRank != CurrentStyleRank)
    {
        CurrentStyleRank = NewRank;
    }
    OnStyleChanged.Broadcast(CurrentStyleRank, StylePoints);
}

void UCombatStyleComponent::ResetTimeDilation()
{
    if (UWorld* World = GetWorld())
    {
        UGameplayStatics::SetGlobalTimeDilation(World, 1.0f);
    }
}
