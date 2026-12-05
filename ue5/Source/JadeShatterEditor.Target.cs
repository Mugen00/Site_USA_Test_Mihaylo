using UnrealBuildTool;
using System.Collections.Generic;

public class JadeShatterEditorTarget : TargetRules
{
    public JadeShatterEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V7;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
        ExtraModuleNames.Add("JadeShatter");
    }
}
