#include "JadeGameplayAbility.h"
#include "Cultivation/CultivationComponent.h"
#include "Combat/CombatStyleComponent.h"
#include "GameFramework/Actor.h"

UJadeGameplayAbility::UJadeGameplayAbility()
{
    InstancingPolicy = EGameplayAbilityInstancingPolicy::InstancedPerActor;
}

bool UJadeGameplayAbility::CheckCost(const FGameplayAbilitySpecHandle Handle, const FGameplayAbilityActorInfo* ActorInfo, OUT FGameplayTagContainer* OptionalRelevantTags) const
{
    if (!Super::CheckCost(Handle, ActorInfo, OptionalRelevantTags))
    {
        return false;
    }

    if (ActorInfo && ActorInfo->AvatarActor.IsValid())
    {
        if (const UCultivationComponent* Cult = ActorInfo->AvatarActor->FindComponentByClass<UCultivationComponent>())
        {
            return Cult->CurrentSpiritEnergy >= SpiritEnergyCost;
        }
    }
    return true;
}

void UJadeGameplayAbility::ApplyCost(const FGameplayAbilitySpecHandle Handle, const FGameplayAbilityActorInfo* ActorInfo, const FGameplayAbilityActivationInfo ActivationInfo) const
{
    Super::ApplyCost(Handle, ActorInfo, ActivationInfo);

    if (ActorInfo && ActorInfo->AvatarActor.IsValid())
    {
        if (UCultivationComponent* Cult = ActorInfo->AvatarActor->FindComponentByClass<UCultivationComponent>())
        {
            Cult->ConsumeSpiritEnergy(SpiritEnergyCost);
        }
    }
}

float UJadeGameplayAbility::ComputeScaledDamage(const AActor* InstigatorActor) const
{
    if (!InstigatorActor) return BaseDamage;

    float Mult = 1.0f;
    if (const UCultivationComponent* Cult = InstigatorActor->FindComponentByClass<UCultivationComponent>())
    {
        Mult *= Cult->GetTotalCultivationAttackMultiplier();
    }
    if (const UCombatStyleComponent* Style = InstigatorActor->FindComponentByClass<UCombatStyleComponent>())
    {
        Mult *= Style->GetStyleDamageMultiplier();
    }
    return BaseDamage * Mult;
}
