; 설치 대상 선택 화면을 건너뛰고 항상 현재 사용자용으로 설치한다 (관리자 권한 불필요)
!macro customInstallMode
  StrCpy $isForceCurrentInstall 1
  !ifndef BUILD_UNINSTALLER
    ; electron-builder가 이 뒤에 하는 일을 여기서 마치고, 정해진 폴더를 새 이름으로 고친다
    StrCpy $hasPerMachineInstallation "0"
    StrCpy $hasPerUserInstallation "1"
    !insertmacro setInstallModePerUser
    Call fromOldName
    Abort
  !endif
!macroend

!addincludedir "${BUILD_RESOURCES_DIR}"
!include "tools.nsh"

; 언어마다의 글은 언어 파일을 읽은 뒤에 적어야 한다. electron-builder가 그 자리에서 이 매크로를 부른다
!macro customHeader
  !insertmacro toolsTexts
  !ifndef BUILD_UNINSTALLER
    !insertmacro oldNameTexts
    !insertmacro oldNameFunctions
  !endif
!macroend

; ── 예전 이름(S-Notion)으로 설치한 것을 이어받기 ──
; 설치 번호(electron-builder.yml의 guid)가 같아 electron-builder가 예전 것을 지우고 새로 설치한다. 자료 폴더는 건드리지 않는다. 이름이 달라 끊기는 것만 여기서 잇는다
!define OLD_NAME "S-Notion"
!define OLD_EXE "S-Notion.exe"
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define PINNED "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"
!include "getProcessInfo.nsh"
Var pid
!ifndef BUILD_UNINSTALLER
  ; 예전 앱이 있던 폴더. 비어 있으면 이어받을 것이 없다
  Var oldFolder
!endif
!macro oldNameTexts
  LangString oldRunning 1042 "S-Notion이 켜져 있습니다. 확인을 누르면 끄고 DotMemo로 바꿉니다. 쓴 기록은 그대로 남습니다."
  LangString oldRunning 1033 "S-Notion is running. Click OK to close it and switch to DotMemo. Your notes stay as they are."
  LangString oldRunning 1041 "S-Notionが起動しています。OKを押すと終了し、DotMemoに切り替えます。ノートはそのまま残ります。"
  LangString oldRunning 2052 "S-Notion 正在运行。点击“确定”将其关闭并换成 DotMemo。您的笔记会原样保留。"
  LangString oldRunning 1066 "S-Notion đang chạy. Nhấn OK để đóng và chuyển sang DotMemo. Ghi chú của bạn vẫn được giữ nguyên."
!macroend
!macro oldNameFunctions
  ; 예전 폴더의 이름이 S-Notion이면 그 옆의 DotMemo에 설치한다. 그대로 두면 S-Notion 안에 DotMemo가 생긴다
  Function fromOldName
    Push $R0
    ReadRegStr $R0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R0 != ""
    ${andIf} ${FileExists} "$R0\${OLD_EXE}"
      StrCpy $oldFolder "$R0"
      ${if} $INSTDIR == $R0
        StrCpy $R0 $INSTDIR "" -9
        ${if} $R0 == "\${OLD_NAME}"
          StrCpy $INSTDIR $INSTDIR -9
          StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
        ${endIf}
      ${endIf}
    ${endIf}
    Pop $R0
  FunctionEnd
  ; 로그인할 때 자동으로 켜기. 값의 이름이 앱 ID라, ID를 바꾸기 전의 것은 가리키는 파일로 찾는다. 새 앱과 새 이름으로 바꾸고 뒤에 붙은 인자는 그대로 둔다
  ; $R4는 찾을 파일, $R3은 따옴표거나 빈 글
  Function moveRun
    StrLen $R1 "$R3$R4$R3"
    StrCpy $R5 0
    ${do}
      ClearErrors
      EnumRegValue $R6 HKCU "${RUN_KEY}" $R5
      ${if} ${Errors}
        ${exitDo}
      ${endIf}
      IntOp $R5 $R5 + 1
      ReadRegStr $R0 HKCU "${RUN_KEY}" $R6
      StrCpy $R2 $R0 $R1
      ${if} $R2 == "$R3$R4$R3"
        StrCpy $R2 $R0 "" $R1
        WriteRegStr HKCU "${RUN_KEY}" "${APP_ID}" "$R3$INSTDIR\${APP_EXECUTABLE_FILENAME}$R3$R2"
        ${if} $R6 != "${APP_ID}"
          DeleteRegValue HKCU "${RUN_KEY}" $R6
        ${endIf}
        ${exitDo}
      ${endIf}
    ${loop}
    ClearErrors
  FunctionEnd
  Function moveRunBoth
    StrCpy $R3 '"'
    Call moveRun
    StrCpy $R3 ""
    Call moveRun
  FunctionEnd
!macroend
; 창 없이(/S) 설치할 때는 위의 화면을 지나지 않는다
!macro customInit
  Call fromOldName
!macroend
; 예전 앱이 켜져 있으면 끄기 전에 묻는다. 끄는 일은 예전 앱의 제거 프로그램이 한다
!macro customCheckAppRunning
  !insertmacro IS_POWERSHELL_AVAILABLE
  !ifndef BUILD_UNINSTALLER
    ${if} $oldFolder != ""
      Push $INSTDIR
      StrCpy $INSTDIR $oldFolder
      !insertmacro FIND_PROCESS "${OLD_EXE}" $R0
      Pop $INSTDIR
      ${if} $R0 == 0
        MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(oldRunning)" /SD IDOK IDOK closeOld
        Quit
        closeOld:
      ${endIf}
    ${endIf}
  !endif
  !insertmacro _CHECK_APP_RUNNING
!macroend
; 앱 ID가 적힌 바로가기. 알림과 작업 표시줄의 묶음이 이 값으로 앱을 찾는다. 있을 때만 고친다
!macro giveId LINK ID
  ${if} ${FileExists} "${LINK}"
    WinShell::SetLnkAUMI "${LINK}" "${ID}"
  ${endIf}
!macroend
!macro fromOldInstall
  ; 이름은 같고 ID만 다른 것(DotMemo 5)도 이어받는다
  StrCpy $R4 "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  Call moveRunBoth
  !insertmacro giveId "$newStartMenuLink" "${APP_ID}"
  !insertmacro giveId "$newDesktopLink" "${APP_ID}"
  !insertmacro giveId "${PINNED}\${SHORTCUT_NAME}.lnk" "${APP_ID}"
  ${if} $oldFolder != ""
    StrCpy $R4 "$oldFolder\${OLD_EXE}"
    Call moveRunBoth
    ; 작업 표시줄에 고정한 것은 없어진 파일을 가리킨다. 파일의 이름이 바뀌면 고정이 풀려 이름은 그대로 둔다
    ${if} ${FileExists} "${PINNED}\${OLD_NAME} 5.lnk"
      CreateShortCut "${PINNED}\${OLD_NAME} 5.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0
      ClearErrors
      WinShell::SetLnkAUMI "${PINNED}\${OLD_NAME} 5.lnk" "${APP_ID}"
    ${endIf}
  ${endIf}
!macroend

; ── 도구 ──
; 바로가기의 이름을 여기에 적어 둔다. 사용자가 지운 바로가기를 업데이트할 때마다 되살리지 않는다
!define TOOL_LINKS "Software\SNotion5\ToolShortcuts"
; $R0 전에 만든 이름, $R1 이번에 쓸 이름. toolKnown, toolKeep, toolShortcut을 차례로 부른다
!macro toolKnown ID
  Push $R0
  Push $R1
  ReadRegStr $R0 HKCU "${TOOL_LINKS}" "${ID}"
  StrCpy $R1 "$(toolTitle_${ID})"
!macroend
; 전에 다른 언어로 만든 이름이면 그대로 둔다. 쓰던 바로가기의 이름이 업데이트할 때 저절로 바뀌지 않는다
!macro toolKeep TITLE
  ${if} $R0 == "${TITLE}"
    StrCpy $R1 "${TITLE}"
  ${endIf}
!macroend
!macro toolShortcut ID
  ${if} $R0 != ""
  ${andIf} $R0 != $R1
  ${andIf} ${FileExists} "$SMPROGRAMS\$R0.lnk"
    ; 도구의 이름이 바뀌었다
    Rename "$SMPROGRAMS\$R0.lnk" "$SMPROGRAMS\$R1.lnk"
  ${endIf}
  ${if} $R0 == ""
  ${orIf} ${FileExists} "$SMPROGRAMS\$R1.lnk"
    CreateShortCut "$SMPROGRAMS\$R1.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--tool=${ID}" "$INSTDIR\resources\tools\${ID}.ico" 0 "" "" "$(toolNote_${ID})"
    ClearErrors
    ; 켜진 도구 창과 같은 ID라 작업 표시줄에서 하나로 묶인다
    WinShell::SetLnkAUMI "$SMPROGRAMS\$R1.lnk" "${APP_ID}.${ID}"
  ${endIf}
  !insertmacro giveId "${PINNED}\$R1.lnk" "${APP_ID}.${ID}"
  WriteRegStr HKCU "${TOOL_LINKS}" "${ID}" "$R1"
  Pop $R1
  Pop $R0
!macroend
!macro toolUnShortcut ID
  ${ifNot} ${isUpdated}
    Push $R0
    ReadRegStr $R0 HKCU "${TOOL_LINKS}" "${ID}"
    ${if} $R0 != ""
      WinShell::UninstShortcut "$SMPROGRAMS\$R0.lnk"
      Delete "$SMPROGRAMS\$R0.lnk"
    ${endIf}
    WinShell::UninstAppUserModelId "${APP_ID}.${ID}"
    Pop $R0
  ${endIf}
!macroend
; 연결 프로그램. 확장자의 기본값은 건드리지 않으므로 사용자가 쓰던 앱이 그대로 열린다
!macro toolOpens ID
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}" "" "$(toolKind_${ID})"
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}\DefaultIcon" "" "$INSTDIR\resources\tools\${ID}.ico,0"
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}\Application" "ApplicationName" "$(toolTitle_${ID})"
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}\Application" "ApplicationIcon" "$INSTDIR\resources\tools\${ID}.ico,0"
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}\Application" "AppUserModelId" "${APP_ID}.${ID}"
  WriteRegStr HKCU "Software\Classes\SNotion5.Tool.${ID}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --tool=${ID} "%1"'
!macroend
!macro toolExtension ID EXT
  WriteRegStr HKCU "Software\Classes\.${EXT}\OpenWithProgids" "SNotion5.Tool.${ID}" ""
!macroend
!macro toolUnOpens ID
  DeleteRegKey HKCU "Software\Classes\SNotion5.Tool.${ID}"
!macroend
!macro toolUnExtension ID EXT
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "SNotion5.Tool.${ID}"
!macroend

; .md 파일의 '연결 프로그램' 목록에만 넣는다. 사용자가 쓰던 기본 앱은 바꾸지 않는다
!macro customInstall
  WriteRegStr HKCU "Software\Classes\SNotion5.Markdown" "" "Markdown"
  WriteRegStr HKCU "Software\Classes\SNotion5.Markdown\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Classes\SNotion5.Markdown\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
  WriteRegStr HKCU "Software\Classes\.md\OpenWithProgids" "SNotion5.Markdown" ""
  WriteRegStr HKCU "Software\Classes\.markdown\OpenWithProgids" "SNotion5.Markdown" ""
  !insertmacro toolsInstall
  !insertmacro fromOldInstall
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\SNotion5.Markdown"
  DeleteRegValue HKCU "Software\Classes\.md\OpenWithProgids" "SNotion5.Markdown"
  DeleteRegValue HKCU "Software\Classes\.markdown\OpenWithProgids" "SNotion5.Markdown"
  !insertmacro toolsUninstall
  ${ifNot} ${isUpdated}
    DeleteRegKey HKCU "${TOOL_LINKS}"
    DeleteRegKey /ifempty HKCU "Software\SNotion5"
    ; 동영상 편집이 미리 보기에만 쓰는 파일(src/main/platform/os.ts의 previewDir). 원본도 프로젝트도 아니다
    RMDir /r "$LOCALAPPDATA\SNotion-Desktop\VideoPreview"
    ; 클립보드 모음이 모은 것(src/main/tools/clips). 버전을 올릴 때는 지우지 않는다
    RMDir /r "$LOCALAPPDATA\SNotion-Desktop\Clips"
    RMDir "$LOCALAPPDATA\SNotion-Desktop"
  ${endIf}
!macroend
