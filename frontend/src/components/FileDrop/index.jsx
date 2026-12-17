import { useRef, useState } from "react";
import { Box } from "@mui/material";
import Button from "../Button";

// A dashed box to drop files on, with a button that opens the file picker.
// onFiles gets an array of File.
export default function FileDrop({
  id,
  text,
  button,
  accept,
  multiple = false,
  disabled = false,
  onFiles,
}) {
  const [over, setOver] = useState(false);
  const input = useRef(null);

  function drop(event) {
    event.preventDefault();
    setOver(false);
    const files = [...event.dataTransfer.files];
    if (!disabled && files.length)
      onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <Box
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        p: 2,
        border: "1px dashed",
        borderColor: over ? "primary.main" : "ui.dashed",
        borderRadius: "12px",
        bgcolor: over ? "ui.successBg" : "ui.rowHover",
        fontSize: 14,
        color: "text.secondary",
      }}
    >
      <span>{text}</span>
      <Button
        id={id}
        variant="secondary"
        size="small"
        disabled={disabled}
        onClick={() => input.current.click()}
      >
        {button}
      </Button>
      {/* The button above opens it, so it needs no place of its own. */}
      <input
        ref={input}
        id={`${id}-file`}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          const files = [...event.target.files];
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </Box>
  );
}
