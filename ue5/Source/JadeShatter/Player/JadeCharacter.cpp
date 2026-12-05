#include "JadeCharacter.h"
#include "AbilitySystemComponent.h"
#include "Animation/AnimMontage.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "CollisionQueryParams.h"
#include "CollisionShape.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/HitResult.h"
#include "Engine/LocalPlayer.h"
#include "Engine/World.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetMathLibrary.h"
#include "TimerManager.h"
#include "AI/BossBaseCharacter.h"

AJadeCharacter::AJadeCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    GetCapsuleComponent()->InitCapsuleSize(42.0f, 90.0f);
    bUseControllerRotationPitch = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationRoll = false;

    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 640.0f, 0.0f);
    GetCharacterMovement()->JumpZVelocity = 680.0f;
    GetCharacterMovement()->AirControl = 0.65f;
    GetCharacterMovement()->MaxWalkSpeed = 620.0f;
    JumpMaxCount = 2; // Qinggong double-jump

    CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    CameraBoom->SetupAttachment(RootComponent);
    CameraBoom->TargetArmLength = 420.0f;
    CameraBoom->SocketOffset = FVector(0.0f, 55.0f, 65.0f);
    CameraBoom->bUsePawnControlRotation = true;
    CameraBoom->bEnableCameraLag = true;
    CameraBoom->CameraLagSpeed = 12.0f;

    FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
    FollowCamera->bUsePawnControlRotation = false;

    AbilitySystemComponent = CreateDefaultSubobject<UAbilitySystemComponent>(TEXT("AbilitySystemComponent"));
    CultivationComp = CreateDefaultSubobject<UCultivationComponent>(TEXT("CultivationComp"));
    CombatStyleComp = CreateDefaultSubobject<UCombatStyleComponent>(TEXT("CombatStyleComp"));

    WeaponKatanaMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponKatanaMesh"));
    WeaponKatanaMesh->SetupAttachment(GetMesh(), TEXT("hand_r_socket"));
    WeaponKatanaMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

    WeaponTonfaRMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponTonfaRMesh"));
    WeaponTonfaRMesh->SetupAttachment(GetMesh(), TEXT("hand_r_socket"));
    WeaponTonfaRMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    WeaponTonfaRMesh->SetVisibility(false);

    WeaponTonfaLMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponTonfaLMesh"));
    WeaponTonfaLMesh->SetupAttachment(GetMesh(), TEXT("hand_l_socket"));
    WeaponTonfaLMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    WeaponTonfaLMesh->SetVisibility(false);

    WeaponSaiRMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponSaiRMesh"));
    WeaponSaiRMesh->SetupAttachment(GetMesh(), TEXT("hand_r_socket"));
    WeaponSaiRMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    WeaponSaiRMesh->SetVisibility(false);

    WeaponSaiLMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponSaiLMesh"));
    WeaponSaiLMesh->SetupAttachment(GetMesh(), TEXT("hand_l_socket"));
    WeaponSaiLMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    WeaponSaiLMesh->SetVisibility(false);

    WeaponGuandaoMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WeaponGuandaoMesh"));
    WeaponGuandaoMesh->SetupAttachment(GetMesh(), TEXT("hand_r_socket"));
    WeaponGuandaoMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    WeaponGuandaoMesh->SetVisibility(false);
}

UAbilitySystemComponent* AJadeCharacter::GetAbilitySystemComponent() const
{
    return AbilitySystemComponent;
}

void AJadeCharacter::LoadDefaultAnimSequences()
{
    auto LoadSeq = [](const TCHAR* AssetPath) -> UAnimSequence*
    {
        return LoadObject<UAnimSequence>(nullptr, AssetPath);
    };

    if (!IdleAnim)      IdleAnim = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Idle.Anim_Idle"));
    if (!RunAnim)       RunAnim = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Run.Anim_Run"));
    if (!GhoststepAnim) GhoststepAnim = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Ghoststep.Anim_Ghoststep"));
    if (!ParryAnim)     ParryAnim = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Parry.Anim_Parry"));

    if (UnarmedComboAnims.Num() == 0)
    {
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Unarmed_Combo.Anim_Unarmed_Combo")))
            UnarmedComboAnims.Add(S);
    }
    if (KatanaComboAnims.Num() == 0)
    {
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Katana_Slash01.Anim_Katana_Slash01")))
            KatanaComboAnims.Add(S);
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Katana_Slash02.Anim_Katana_Slash02")))
            KatanaComboAnims.Add(S);
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Katana_Guard_Chudan.Anim_Katana_Guard_Chudan")))
            KatanaComboAnims.Add(S);
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Katana_Guard_Low.Anim_Katana_Guard_Low")))
            KatanaComboAnims.Add(S);
    }
    if (TonfaComboAnims.Num() == 0)
    {
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Tonfa_Flurry.Anim_Tonfa_Flurry")))
            TonfaComboAnims.Add(S);
    }
    if (SaiComboAnims.Num() == 0)
    {
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Sai_Combo.Anim_Sai_Combo")))
            SaiComboAnims.Add(S);
    }
    if (GuandaoComboAnims.Num() == 0)
    {
        if (UAnimSequence* S = LoadSeq(TEXT("/Game/Characters/LinXuan/Animations/Anim_Guandao_Sweep.Anim_Guandao_Sweep")))
            GuandaoComboAnims.Add(S);
    }
}

void AJadeCharacter::PlaySequenceFallback(UAnimSequence* Seq, float Rate)
{
    if (!Seq || !GetMesh()) return;
    GetMesh()->SetAnimationMode(EAnimationMode::AnimationSingleNode);
    GetMesh()->SetPlayRate(Rate);
    GetMesh()->PlayAnimation(Seq, false);
    ActionAnimLockTimer = FMath::Max(0.28f, Seq->GetPlayLength() / FMath::Max(Rate, 0.1f));
    bIsPlayingIdleFallback = false;
    bIsPlayingRunFallback = false;
}

void AJadeCharacter::BeginPlay()
{
    Super::BeginPlay();

    LoadDefaultAnimSequences();
    if (GetMesh() && !GetMesh()->GetAnimInstance() && IdleAnim)
    {
        GetMesh()->SetAnimationMode(EAnimationMode::AnimationSingleNode);
        GetMesh()->PlayAnimation(IdleAnim, true);
        bIsPlayingIdleFallback = true;
    }

    if (APlayerController* PC = Cast<APlayerController>(Controller))
    {
        if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
        {
            if (DefaultMappingContext)
            {
                Sub->AddMappingContext(DefaultMappingContext, 0);
            }
        }
    }
}

void AJadeCharacter::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);

    if (ComboResetTimer > 0.0f)
    {
        ComboResetTimer -= DeltaTime;
        if (ComboResetTimer <= 0.0f)
        {
            ComboStepIndex = 0;
        }
    }

    if (ActionAnimLockTimer > 0.0f)
    {
        ActionAnimLockTimer -= DeltaTime;
    }
    else if (GetMesh() && GetMesh()->GetAnimationMode() == EAnimationMode::AnimationSingleNode)
    {
        const float Speed2D = GetVelocity().Size2D();
        if (Speed2D > 25.0f && RunAnim)
        {
            if (!bIsPlayingRunFallback)
            {
                GetMesh()->SetPlayRate(1.0f);
                GetMesh()->PlayAnimation(RunAnim, true);
                bIsPlayingRunFallback = true;
                bIsPlayingIdleFallback = false;
            }
        }
        else if (IdleAnim)
        {
            if (!bIsPlayingIdleFallback)
            {
                GetMesh()->SetPlayRate(1.0f);
                GetMesh()->PlayAnimation(IdleAnim, true);
                bIsPlayingIdleFallback = true;
                bIsPlayingRunFallback = false;
            }
        }
    }

    if (LockedTarget && Controller)
    {
        if (FVector::Dist(GetActorLocation(), LockedTarget->GetActorLocation()) > LockOnRange * 1.3f)
        {
            LockedTarget = nullptr;
            return;
        }
        const FRotator LookRot = UKismetMathLibrary::FindLookAtRotation(GetActorLocation(), LockedTarget->GetActorLocation() + FVector(0, 0, 40.0f));
        const FRotator TargetCtrl = FRotator(FMath::Clamp(LookRot.Pitch - 12.0f, -35.0f, 20.0f), LookRot.Yaw, 0.0f);
        Controller->SetControlRotation(FMath::RInterpTo(Controller->GetControlRotation(), TargetCtrl, DeltaTime, 7.5f));
    }
}

void AJadeCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent))
    {
        if (MoveAction) EIC->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AJadeCharacter::Move);
        if (LookAction) EIC->BindAction(LookAction, ETriggerEvent::Triggered, this, &AJadeCharacter::Look);
        if (JumpAction) EIC->BindAction(JumpAction, ETriggerEvent::Started, this, &AJadeCharacter::HandleQinggongJump);
        if (GhoststepAction) EIC->BindAction(GhoststepAction, ETriggerEvent::Started, this, &AJadeCharacter::PerformGhoststep);
        if (LightAttackAction) EIC->BindAction(LightAttackAction, ETriggerEvent::Started, this, &AJadeCharacter::PerformLightCombo);
        if (HeavyAttackAction) EIC->BindAction(HeavyAttackAction, ETriggerEvent::Started, this, &AJadeCharacter::PerformHeavyLauncher);
        if (ParryAction) EIC->BindAction(ParryAction, ETriggerEvent::Started, this, &AJadeCharacter::PerformParry);
        if (SwitchWeaponAction) EIC->BindAction(SwitchWeaponAction, ETriggerEvent::Started, this, &AJadeCharacter::CycleSpiritWeapon);
        if (CycleElementAction) EIC->BindAction(CycleElementAction, ETriggerEvent::Started, this, &AJadeCharacter::CycleHeavenlyElement);
        if (LockOnAction) EIC->BindAction(LockOnAction, ETriggerEvent::Started, this, &AJadeCharacter::ToggleLockOn);
    }
}

void AJadeCharacter::Move(const FInputActionValue& Value)
{
    const FVector2D Vec = Value.Get<FVector2D>();
    if (!Controller) return;

    const FRotator YawRot(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
    const FVector Fwd = FRotationMatrix(YawRot).GetUnitAxis(EAxis::X);
    const FVector Right = FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y);
    AddMovementInput(Fwd, Vec.Y);
    AddMovementInput(Right, Vec.X);
}

void AJadeCharacter::Look(const FInputActionValue& Value)
{
    if (LockedTarget) return;
    const FVector2D Vec = Value.Get<FVector2D>();
    AddControllerYawInput(Vec.X);
    AddControllerPitchInput(Vec.Y);
}

void AJadeCharacter::HandleQinggongJump()
{
    Jump();
    if (CombatStyleComp && GetCharacterMovement()->IsFalling())
    {
        CombatStyleComp->RegisterCombatAction(TEXT("QinggongAirStep"), 10.0f, true);
    }
}

void AJadeCharacter::PerformGhoststep()
{
    const FVector DashDir = GetLastMovementInputVector().IsNearlyZero() ? GetActorForwardVector() : GetLastMovementInputVector().GetSafeNormal();
    LaunchCharacter(DashDir * 1450.0f + FVector(0, 0, 120.0f), true, false);
    bGhoststepIFrameActive = true;

    FTimerHandle Handle;
    TWeakObjectPtr<AJadeCharacter> WeakThis(this);
    GetWorldTimerManager().SetTimer(Handle, [WeakThis]()
    {
        if (WeakThis.IsValid())
        {
            WeakThis->bGhoststepIFrameActive = false;
        }
    }, 0.34f, false);

    if (GhoststepMontage && GetMesh() && GetMesh()->GetAnimInstance())
    {
        PlayAnimMontage(GhoststepMontage, 1.35f);
    }
    else
    {
        PlaySequenceFallback(GhoststepAnim, 1.35f);
    }
}

void AJadeCharacter::PerformLightCombo()
{
    if (!CombatStyleComp) return;

    if (GetCharacterMovement()->IsFalling())
    {
        LaunchCharacter(FVector(0, 0, 260.0f), false, true); // DMC5 Air-Juggle suspension
    }

    const TArray<TObjectPtr<UAnimMontage>>* ActiveMontages = &LightComboMontages;
    const TArray<TObjectPtr<UAnimSequence>>* ActiveAnims = &KatanaComboAnims;
    float BaseDmg = 95.0f;
    float StaggerDmg = 18.0f;
    float Range = 290.0f;

    switch (CombatStyleComp->ActiveWeapon)
    {
    case ESpiritWeaponType::Unarmed:
        if (UnarmedComboMontages.Num() > 0) ActiveMontages = &UnarmedComboMontages;
        ActiveAnims = &UnarmedComboAnims;
        BaseDmg = 85.0f; StaggerDmg = 24.0f; Range = 230.0f;
        break;
    case ESpiritWeaponType::Katana:
        if (KatanaComboMontages.Num() > 0) ActiveMontages = &KatanaComboMontages;
        ActiveAnims = &KatanaComboAnims;
        BaseDmg = 110.0f; StaggerDmg = 20.0f; Range = 310.0f;
        break;
    case ESpiritWeaponType::Tonfa:
        if (TonfaComboMontages.Num() > 0) ActiveMontages = &TonfaComboMontages;
        ActiveAnims = &TonfaComboAnims;
        BaseDmg = 78.0f; StaggerDmg = 32.0f; Range = 245.0f;
        break;
    case ESpiritWeaponType::TwinSai:
        if (SaiComboMontages.Num() > 0) ActiveMontages = &SaiComboMontages;
        ActiveAnims = &SaiComboAnims;
        BaseDmg = 96.0f; StaggerDmg = 24.0f; Range = 255.0f;
        break;
    case ESpiritWeaponType::GuandaoSpear:
        if (GuandaoComboMontages.Num() > 0) ActiveMontages = &GuandaoComboMontages;
        ActiveAnims = &GuandaoComboAnims;
        BaseDmg = 135.0f; StaggerDmg = 28.0f; Range = 420.0f;
        break;
    }

    const float PlayRate = CombatStyleComp->bIsDomainAwakened ? 1.25f : 1.0f;
    if (ActiveMontages->Num() > 0 && GetMesh() && GetMesh()->GetAnimInstance())
    {
        UAnimMontage* Montage = (*ActiveMontages)[ComboStepIndex % ActiveMontages->Num()];
        if (Montage) PlayAnimMontage(Montage, PlayRate);
    }
    else if (ActiveAnims->Num() > 0)
    {
        UAnimSequence* Seq = (*ActiveAnims)[ComboStepIndex % ActiveAnims->Num()];
        PlaySequenceFallback(Seq, PlayRate);
    }

    ExecuteMeleeTrace(BaseDmg, StaggerDmg, Range, false);
    CombatStyleComp->RegisterCombatAction(
        FName(*FString::Printf(TEXT("Style_%d_%d"), static_cast<int32>(CombatStyleComp->ActiveWeapon), ComboStepIndex)),
        20.0f,
        GetCharacterMovement()->IsFalling()
    );
    ComboStepIndex = (ComboStepIndex + 1) % 3;
    ComboResetTimer = 1.6f;
}

void AJadeCharacter::PerformHeavyLauncher()
{
    if (!CombatStyleComp) return;

    if (HeavyLauncherMontage && GetMesh() && GetMesh()->GetAnimInstance())
    {
        PlayAnimMontage(HeavyLauncherMontage, 1.0f);
    }
    else if (GuandaoComboAnims.Num() > 0)
    {
        PlaySequenceFallback(GuandaoComboAnims[0], 1.1f);
    }
    const float Range = CombatStyleComp->ActiveWeapon == ESpiritWeaponType::GuandaoSpear ? 440.0f : 330.0f;
    ExecuteMeleeTrace(165.0f, 34.0f, Range, true);
    CombatStyleComp->RegisterCombatAction(TEXT("HeavyLauncher"), 28.0f, GetCharacterMovement()->IsFalling());
}

void AJadeCharacter::PerformParry()
{
    bParryWindowActive = true;
    if (ParryMontage && GetMesh() && GetMesh()->GetAnimInstance())
    {
        PlayAnimMontage(ParryMontage, 1.2f);
    }
    else
    {
        PlaySequenceFallback(ParryAnim, 1.2f);
    }
    FTimerHandle Handle;
    TWeakObjectPtr<AJadeCharacter> WeakThis(this);
    GetWorldTimerManager().SetTimer(Handle, [WeakThis]()
    {
        if (WeakThis.IsValid())
        {
            WeakThis->bParryWindowActive = false;
        }
    }, 0.36f, false);
}

void AJadeCharacter::CycleSpiritWeapon()
{
    if (!CombatStyleComp) return;

    const uint8 Next = (static_cast<uint8>(CombatStyleComp->ActiveWeapon) + 1) % 5;
    const ESpiritWeaponType NewStyle = static_cast<ESpiritWeaponType>(Next);
    CombatStyleComp->SwitchWeapon(NewStyle);

    if (WeaponKatanaMesh)  WeaponKatanaMesh->SetVisibility(NewStyle == ESpiritWeaponType::Katana);
    if (WeaponTonfaRMesh)  WeaponTonfaRMesh->SetVisibility(NewStyle == ESpiritWeaponType::Tonfa);
    if (WeaponTonfaLMesh)  WeaponTonfaLMesh->SetVisibility(NewStyle == ESpiritWeaponType::Tonfa);
    if (WeaponSaiRMesh)    WeaponSaiRMesh->SetVisibility(NewStyle == ESpiritWeaponType::TwinSai);
    if (WeaponSaiLMesh)    WeaponSaiLMesh->SetVisibility(NewStyle == ESpiritWeaponType::TwinSai);
    if (WeaponGuandaoMesh) WeaponGuandaoMesh->SetVisibility(NewStyle == ESpiritWeaponType::GuandaoSpear);
}

void AJadeCharacter::CycleHeavenlyElement()
{
    if (!CultivationComp) return;

    const uint8 Next = (static_cast<uint8>(CultivationComp->ActiveElement) + 1) % 3;
    CultivationComp->SwitchHeavenlyElement(static_cast<EHeavenlyElement>(Next));
}

void AJadeCharacter::ToggleLockOn()
{
    if (LockedTarget)
    {
        LockedTarget = nullptr;
        return;
    }

    TArray<AActor*> Bosses;
    UGameplayStatics::GetAllActorsOfClass(GetWorld(), ABossBaseCharacter::StaticClass(), Bosses);
    float BestDist = LockOnRange;
    for (AActor* B : Bosses)
    {
        if (!B) continue;
        const float D = FVector::Dist(GetActorLocation(), B->GetActorLocation());
        if (D < BestDist)
        {
            BestDist = D;
            LockedTarget = B;
        }
    }
}

void AJadeCharacter::ExecuteMeleeTrace(float BaseDmg, float StaggerDmg, float Range, bool bLauncher)
{
    UWorld* World = GetWorld();
    if (!World || !CultivationComp || !CombatStyleComp) return;

    FHitResult Hit;
    const FVector Start = GetActorLocation() + FVector(0, 0, 40.0f);
    const FVector End = Start + GetActorForwardVector() * Range;
    FCollisionQueryParams Params;
    Params.AddIgnoredActor(this);

    if (World->SweepSingleByChannel(Hit, Start, End, FQuat::Identity, ECC_Pawn, FCollisionShape::MakeSphere(85.0f), Params))
    {
        if (ABossBaseCharacter* Boss = Cast<ABossBaseCharacter>(Hit.GetActor()))
        {
            const float Mult = CultivationComp->GetTotalCultivationAttackMultiplier() * CombatStyleComp->GetStyleDamageMultiplier();
            Boss->ReceiveJadeStrike(BaseDmg * Mult, StaggerDmg, this, false);
            CombatStyleComp->TriggerHitstop(bLauncher ? 0.075f : 0.045f);
            if (bLauncher && Boss->CombatState == EBossCombatState::Staggered)
            {
                Boss->LaunchCharacter(FVector(0, 0, 620.0f), false, true);
            }
        }
    }
}
