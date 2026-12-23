; Installs for the current Windows user only, so no administrator password is needed.
Unicode true
!include MUI2.nsh
!define APP "Yerevan The Return"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\YerevanTheReturn"
Name "Yerevan: The Return"
OutFile "${WORK}\Yerevan-The-Return-Setup.exe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
InstallDir "$LOCALAPPDATA\Programs\${APP}"
!define MUI_ICON "${WORK}\icon.ico"
!define MUI_UNICON "${WORK}\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Armenian"
!insertmacro MUI_LANGUAGE "Russian"
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Yerevan: The Return"
VIAddVersionKey /LANG=1033 "FileDescription" "Yerevan: The Return, installer"
VIAddVersionKey /LANG=1033 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Yerevan: The Return"
Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP}"
FunctionEnd
Function un.onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP}"
FunctionEnd
Section
  ; an older copy that is still running keeps its files locked
  ClearErrors
  ${If} ${FileExists} "$INSTDIR\${APP}.exe"
    Delete "$INSTDIR\${APP}.exe"
    ${If} ${Errors}
      MessageBox MB_OK "Close the game first, then start the installer again." /SD IDOK
      Abort
    ${EndIf}
    RMDir /r "$INSTDIR\resources\app"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "${WORK}\win\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\${APP}.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe"
  ; the same choice as Settings, Display, Graphics, High performance, for this game only
  WriteRegStr HKCU "Software\Microsoft\DirectX\UserGpuPreferences" "$INSTDIR\${APP}.exe" "GpuPreference=2;"
  WriteRegStr HKCU "${UN}" "DisplayName" "Yerevan: The Return"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
; the player's own game (AppData\Roaming) is kept, so installing again continues it
Section "Uninstall"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegValue HKCU "Software\Microsoft\DirectX\UserGpuPreferences" "$INSTDIR\${APP}.exe"
  DeleteRegKey HKCU "${UN}"
SectionEnd
