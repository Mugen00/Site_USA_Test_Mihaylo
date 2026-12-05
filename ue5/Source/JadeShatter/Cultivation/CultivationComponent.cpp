#include "CultivationComponent.h"

UCultivationComponent::UCultivationComponent()
{
    PrimaryComponentTick.bCanEverTick = false;
}

void UCultivationComponent::GainCultivationQi(float Amount)
{
    if (Amount <= 0.0f) return;
    CurrentQiXP = FMath::Min(CurrentQiXP + Amount, RequiredQiXP);
}

bool UCultivationComponent::CanAttemptBreakthrough() const
{
    return CurrentQiXP >= RequiredQiXP && CurrentRealm != ECultivationRealm::HeavenlyLord;
}

bool UCultivationComponent::ExecuteBreakthrough()
{
    if (!CanAttemptBreakthrough())
    {
        return false;
    }

    const uint8 NextIndex = static_cast<uint8>(CurrentRealm) + 1;
    CurrentRealm = static_cast<ECultivationRealm>(NextIndex);
    CurrentQiXP = 0.0f;
    RequiredQiXP *= 1.65f;
    MaxSpiritEnergy += 25.0f;
    CurrentSpiritEnergy = MaxSpiritEnergy;

    OnRealmBreakthrough.Broadcast(CurrentRealm, static_cast<int32>(NextIndex));
    return true;
}

void UCultivationComponent::AbsorbBossSpiritCore(const FSpiritCoreData& NewCore)
{
    for (const FSpiritCoreData& Existing : AbsorbedCores)
    {
        if (Existing.CoreId == NewCore.CoreId)
        {
            return;
        }
    }

    AbsorbedCores.Add(NewCore);
    OnSpiritCoreAbsorbed.Broadcast(NewCore);
}

void UCultivationComponent::SwitchHeavenlyElement(EHeavenlyElement NextElement)
{
    if (ActiveElement == NextElement) return;
    ActiveElement = NextElement;
    OnElementSwitched.Broadcast(ActiveElement);
}

float UCultivationComponent::GetTotalCultivationAttackMultiplier() const
{
    const float RealmBonus = 1.0f + static_cast<float>(CurrentRealm) * 0.18f;
    float CoreBonus = 0.0f;
    for (const FSpiritCoreData& Core : AbsorbedCores)
    {
        CoreBonus += Core.BonusAttackMultiplier;
    }
    return RealmBonus + CoreBonus;
}

bool UCultivationComponent::ConsumeSpiritEnergy(float Cost)
{
    if (CurrentSpiritEnergy < Cost)
    {
        return false;
    }
    CurrentSpiritEnergy -= Cost;
    return true;
}

void UCultivationComponent::RestoreSpiritEnergy(float Amount)
{
    CurrentSpiritEnergy = FMath::Clamp(CurrentSpiritEnergy + Amount, 0.0f, MaxSpiritEnergy);
}
