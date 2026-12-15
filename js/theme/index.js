import { createTheme } from '@mui/material/styles';
import palette from './palette';

export const getTheme = () => {
  return createTheme({
    palette,
    zIndex: {
      appBar: 1100,
      drawer: 1200
    },
    typography: {
      fontSize: 12
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: theme => ({
          html: {
            // Inherited by scrollable panels, independent of the browser or viewer color scheme.
            scrollbarColor: `${palette.dividerDark} ${palette.white}`
          },
          // Moorhen's ligand builder portals these elements to body with inline z-indices.
          'body > .lhasa_menu, body > .lhasa_popover': {
            zIndex: '1 !important'
          },
          'body > .lhasa_tooltip_popup': {
            zIndex: '2 !important'
          },
          // Bare Poppers include Observations, Computed Inspirations and tag editors.
          // Zero specificity preserves the higher layers supplied by MUI tooltips and autocomplete.
          ':where(body > .MuiPopper-root)': {
            zIndex: theme.zIndex.appBar - 1
          }
        })
      },
      MuiButton: {
        defaultProps: {
          color: 'inherit'
        }
      },
      MuiCheckbox: {
        defaultProps: {
          color: 'secondary'
        }
      },
      MuiFormControl: {
        defaultProps: {
          variant: 'standard'
        }
      },
      MuiIconButton: {
        defaultProps: {
          size: 'large'
        }
      },
      MuiLink: {
        defaultProps: {
          underline: 'hover'
        }
      },
      MuiRadio: {
        defaultProps: {
          color: 'secondary'
        }
      },
      MuiSelect: {
        defaultProps: {
          variant: 'standard'
        }
      },
      MuiSwitch: {
        defaultProps: {
          color: 'secondary'
        }
      },
      MuiTabs: {
        defaultProps: {
          indicatorColor: 'secondary',
          textColor: 'inherit'
        }
      },
      MuiTextField: {
        defaultProps: {
          variant: 'standard'
        }
      },
      MuiTooltip: {
        defaultProps: {
          enterDelay: 1000,
          enterNextDelay: 1000
        },
        styleOverrides: {
          tooltip: {
            fontSize: '0.9em'
          }
        }
      }
    }
  });
};
