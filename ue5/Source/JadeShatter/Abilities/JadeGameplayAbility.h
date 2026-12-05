#pragma once

#include "CoreMinimal.h"
#include "Abilities/GameplayAbility.h"
#include "JadeGameplayAbility.generated.h"

UCLASS()
class JADESHATTER_API UJadeGameplayAbility : public UGameplayAbility
{
    GENERATED_BODY()

public:
    UJadeGameplayAbility();

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Cost")
    float SpiritEnergyCost = 20.0f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Feel")
    float BaseDamage = 45.0f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Feel")
    float StaggerDamage = 18.0f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Feel")
    float HitstopDuration = 0.06f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Style")
    float BaseStyleGain = 18.0f;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Jade|Style")
    bool bCanActivateMidAir = true;

    virtual bool CheckCost(const FGameplayAbilitySpecHandle Handle, const FGameplayAbilityActorInfo* ActorInfo, OUT FGameplayTagContainer* OptionalRelevantTags = nullptr) const override;
    virtual void ApplyCost(const FGameplayAbilitySpecHandle Handle, const FGameplayAbilityActorInfo* ActorInfo, const FGameplayAbilityActivationInfo ActivationInfo) const override;

    UFUNCTION(BlueprintPure, Category = "Jade|Damage")
    float ComputeScaledDamage(const AActor* InstigatorActor) const;
};
