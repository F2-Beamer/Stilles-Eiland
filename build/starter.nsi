; Eine einzelne EXE: entpackt das Spiel nur beim ersten Start einer Version und startet es danach sofort.
Unicode true
!include LogicLib.nsh
!include FileFunc.nsh
Name "Stilles Eiland"
OutFile "${ZIEL}"
Icon "${SYMBOL}"
RequestExecutionLevel user
SilentInstall silent
SetCompressor zlib
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Stilles Eiland"
VIAddVersionKey "FileDescription" "Stilles Eiland"
VIAddVersionKey "FileVersion" "1.0.0"
VIAddVersionKey "LegalCopyright" ""

Section
  StrCpy $INSTDIR "$LOCALAPPDATA\Stilles Eiland Programm"
  ; Nur für automatische Prüfungen: anderer Ablageort
  ReadEnvStr $0 EILAND_PROGRAMM
  ${If} $0 != ""
    StrCpy $INSTDIR $0
  ${EndIf}
  ${IfNot} ${FileExists} "$INSTDIR\stand-${STAND}.txt"
    ; Ein zweiter Doppelklick während des Entpackens soll nicht stören.
    System::Call 'kernel32::CreateMutex(p 0, i 0, t "StillesEilandEntpacken") p .r1 ?e'
    Pop $0
    ${If} $0 = 183
      Quit
    ${EndIf}
    ClearErrors
    ${If} ${FileExists} "$INSTDIR\spiel\*.*"
      Delete "$INSTDIR\spiel\Stilles Eiland.exe"
      ${If} ${Errors}
        MessageBox MB_OK|MB_ICONINFORMATION "Stilles Eiland läuft noch. Bitte beende das Spiel und starte die neue Version dann erneut."
        Quit
      ${EndIf}
      Delete "$INSTDIR\stand-*.txt"
      RMDir /r "$INSTDIR\spiel"
    ${EndIf}
    InitPluginsDir
    Banner::show /NOUNLOAD /set 76 "Stilles Eiland" "Wird einmalig eingerichtet ..."
    ClearErrors
    SetOutPath "$INSTDIR\spiel"
    File /r "${QUELLE}\*.*"
    ${If} ${Errors}
      Banner::destroy
      MessageBox MB_OK|MB_ICONEXCLAMATION "Das Spiel konnte nicht eingerichtet werden. Bitte prüfe, ob auf dem Laufwerk 400 MB frei sind."
      Quit
    ${EndIf}
    FileOpen $0 "$INSTDIR\stand-${STAND}.txt" w
    FileClose $0
    Banner::destroy
  ${EndIf}
  SetOutPath "$INSTDIR\spiel"
  ${GetParameters} $0
  Exec '"$INSTDIR\spiel\Stilles Eiland.exe" $0'
SectionEnd
