#include "JadeCommonHUDWidget.h"
#include "Components/ProgressBar.h"
#include "Components/TextBlock.h"
#include "Components/Border.h"
#include "CommonInputSubsystem.h"
#include "CommonInputTypeEnum.h"
#include "Engine/LocalPlayer.h"

void UJadeCommonHUDWidget::NativeConstruct()
{
    Super::NativeConstruct();

    if (const ULocalPlayer* LP = GetOwningLocalPlayer())
    {
        if (const UCommonInputSubsystem* InputSub = ULocalPlayer::GetSubsystem<UCommonInputSubsystem>(LP))
        {
            const bool bGamepad = (InputSub->GetCurrentInputType() == ECommonInputType::Gamepad);
            OnInputMethodUpdated(bGamepad);
        }
    }
}

void UJadeCommonHUDWidget::UpdateVitals(float HealthNormalized, float QiNormalized, float ShaChiNormalized)
{
    if (HealthBar) HealthBar->SetPercent(FMath::Clamp(HealthNormalized, 0.0f, 1.0f));
    if (QiBar)     QiBar->SetPercent(FMath::Clamp(QiNormalized, 0.0f, 1.0f));
    if (ShaChiBar) ShaChiBar->SetPercent(FMath::Clamp(ShaChiNormalized, 0.0f, 1.0f));
}

void UJadeCommonHUDWidget::UpdateStyleAndWeapon(EStyleRank Rank, float StyleMeter, ESpiritWeaponType ActiveWeapon)
{
    (void)StyleMeter;

    if (StyleRankText)
    {
        static const TCHAR* RankNames[] = { TEXT("D"), TEXT("C"), TEXT("B"), TEXT("A"), TEXT("S"), TEXT("SS"), TEXT("SSS") };
        const int32 Idx = FMath::Clamp(static_cast<int32>(Rank), 0, 6);
        StyleRankText->SetText(FText::FromString(RankNames[Idx]));
    }

    if (ActiveWeaponText)
    {
        FString Label = TEXT("Катана");
        switch (ActiveWeapon)
        {
        case ESpiritWeaponType::Unarmed:      Label = TEXT("Кулак"); break;
        case ESpiritWeaponType::Katana:       Label = TEXT("Катана"); break;
        case ESpiritWeaponType::Tonfa:        Label = TEXT("Тонфу"); break;
        case ESpiritWeaponType::TwinSai:      Label = TEXT("Сай"); break;
        case ESpiritWeaponType::GuandaoSpear: Label = TEXT("Гуаньдао"); break;
        }
        ActiveWeaponText->SetText(FText::FromString(Label));
    }
}
