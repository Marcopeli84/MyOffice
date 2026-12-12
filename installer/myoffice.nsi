Unicode true
!include "MUI2.nsh"
!include "versione.nsh"
!include "FileFunc.nsh"
Name "MyOffice"
!ifdef AGGIORNA
OutFile "..\dist\MyOffice-Aggiorna.exe"
!else
OutFile "..\dist\MyOffice-Installa.exe"
!endif
InstallDir "$LOCALAPPDATA\Programs\MyOffice"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "..\src\icon.ico"
!define MUI_UNICON "..\src\icon.ico"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MyOffice"
!define CAPS "Software\MyOffice\Capabilities"
VIProductVersion "${VERSIONE}.0"
VIAddVersionKey /LANG=1040 "ProductName" "MyOffice"
VIAddVersionKey /LANG=1040 "FileDescription" "Installazione di MyOffice"
VIAddVersionKey /LANG=1040 "FileVersion" "${VERSIONE}"
VIAddVersionKey /LANG=1040 "CompanyName" "Giovannini Arredamenti"
VIAddVersionKey /LANG=1040 "LegalCopyright" "Giovannini Arredamenti"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\MyOffice.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Apri MyOffice"
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Scegli MyOffice come app predefinita"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION OpenDefaults
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Italian"

; dopo un aggiornamento automatico riapre il programma
Function .onInstSuccess
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RIAVVIA" $1
  IfErrors +2
  Exec '"$INSTDIR\MyOffice.exe"'
FunctionEnd

Function OpenDefaults
  ExecShell "open" "ms-settings:defaultapps?registeredAppUser=MyOffice"
FunctionEnd

!macro ASSOC EXT DESC
  WriteRegStr HKCU "Software\Classes\MyOffice.${EXT}" "" "${DESC}"
  WriteRegStr HKCU "Software\Classes\MyOffice.${EXT}\DefaultIcon" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\Classes\MyOffice.${EXT}\shell\open\command" "" '"$INSTDIR\MyOffice.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\.${EXT}\OpenWithProgids" "MyOffice.${EXT}" ""
  WriteRegStr HKCU "${CAPS}\FileAssociations" ".${EXT}" "MyOffice.${EXT}"
!macroend
!macro UNASSOC EXT
  DeleteRegKey HKCU "Software\Classes\MyOffice.${EXT}"
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "MyOffice.${EXT}"
!macroend

Section
  ; se MyOffice si sta ancora chiudendo (aggiornamento), aspetta fino a 30 secondi
  StrCpy $0 0
attesa:
  ClearErrors
  Delete "$INSTDIR\MyOffice.exe"
  IfErrors 0 libero
  IntOp $0 $0 + 1
  IntCmp $0 60 0 0 occupato
  Sleep 500
  Goto attesa
occupato:
  MessageBox MB_OK|MB_ICONEXCLAMATION "Chiudi MyOffice e riprova." /SD IDOK
  Abort
libero:
  SetOutPath "$INSTDIR"
  File /r "..\dist\win-unpacked\*.*"
  File "..\src\icon.ico"
  ; motore di conversione per .doc, .odt, .rtf (preparato dalla build)
!ifndef AGGIORNA
  File /nonfatal /r "..\convertitore"
!endif
  CreateShortcut "$DESKTOP\MyOffice.lnk" "$INSTDIR\MyOffice.exe" "" "$INSTDIR\icon.ico"
  CreateShortcut "$SMPROGRAMS\MyOffice.lnk" "$INSTDIR\MyOffice.exe" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${CAPS}" "ApplicationName" "MyOffice"
  WriteRegStr HKCU "${CAPS}" "ApplicationDescription" "Scrittura e fogli di calcolo"
  !insertmacro ASSOC "docx" "Documento Word"
  !insertmacro ASSOC "doc" "Documento Word 97-2003"
  !insertmacro ASSOC "odt" "Documento OpenDocument"
  !insertmacro ASSOC "rtf" "Documento RTF"
  !insertmacro ASSOC "xlsx" "Foglio di Excel"
  !insertmacro ASSOC "xlsm" "Foglio di Excel con macro"
  !insertmacro ASSOC "xls" "Foglio di Excel 97-2003"
  !insertmacro ASSOC "ods" "Foglio OpenDocument"
  !insertmacro ASSOC "csv" "File CSV"
  WriteRegStr HKCU "Software\RegisteredApplications" "MyOffice" "${CAPS}"
  WriteUninstaller "$INSTDIR\Disinstalla.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "MyOffice"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSIONE}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Giovannini Arredamenti"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Disinstalla.exe"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\MyOffice.lnk"
  Delete "$SMPROGRAMS\MyOffice.lnk"
  !insertmacro UNASSOC "docx"
  !insertmacro UNASSOC "doc"
  !insertmacro UNASSOC "odt"
  !insertmacro UNASSOC "rtf"
  !insertmacro UNASSOC "xlsx"
  !insertmacro UNASSOC "xlsm"
  !insertmacro UNASSOC "xls"
  !insertmacro UNASSOC "ods"
  !insertmacro UNASSOC "csv"
  DeleteRegValue HKCU "Software\RegisteredApplications" "MyOffice"
  DeleteRegKey HKCU "Software\MyOffice"
  DeleteRegKey HKCU "${UNKEY}"
  ; cartella fissa creata da questo installer
  StrCmp "$INSTDIR" "$LOCALAPPDATA\Programs\MyOffice" 0 +2
  RMDir /r "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
