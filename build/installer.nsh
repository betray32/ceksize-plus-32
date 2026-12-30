; "Scan with CekSize+" in Explorer: on folders, inside folders, and on drives.
; Per user (HKCU), so no administrator rights are needed. The app's settings can turn it off.
!macro CekKey PATH
  WriteRegStr HKCU "Software\Classes\${PATH}\shell\CekSizePlus" "" "$0"
  WriteRegStr HKCU "Software\Classes\${PATH}\shell\CekSizePlus" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr HKCU "Software\Classes\${PATH}\shell\CekSizePlus\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%V"'
!macroend

!macro customInstall
  StrCpy $0 "Scan with CekSize+"
  System::Call 'kernel32::GetUserDefaultUILanguage() i .r1'
  IntOp $1 $1 & 0x3FF
  ${If} $1 = 10
    StrCpy $0 "Analizar con CekSize+"
  ${EndIf}
  !insertmacro CekKey "Directory"
  !insertmacro CekKey "Directory\Background"
  !insertmacro CekKey "Drive"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\Directory\shell\CekSizePlus"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\CekSizePlus"
  DeleteRegKey HKCU "Software\Classes\Drive\shell\CekSizePlus"
!macroend
